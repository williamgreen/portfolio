"use client"

import {
  memo,
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MutableRefObject,
} from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react"
import { cn } from "@/lib/utils"
import { CARD_BG, type CardItem } from "@/components/work/card-face"
import { CardActionLink, cardAction } from "@/components/work/card-action"
import { useDoodles } from "@/components/work/doodles"
import { dotGrid, usePrefersReducedMotion } from "@/components/work/table"
import { StageEngine } from "./stage-engine"
import StageCardFace from "./stage-card"
import StageIndex, { pad } from "./stage-index"
import StageTools from "./stage-tools"
import styles from "./stage.module.css"

// How long a piece stays on the stage before it moves on by itself: long
// enough for its motion to play through once. A still or an icon pack stays
// 5s; a piece with a video stays as long as its video (once it's known, a
// guess until then), within limits; Scene's screens take turns every 3s
// (SCREEN_MS in card-face.tsx), and its last one gets two seconds.
const STILL_MS = 5000
const VIDEO_MS = { min: 5000, max: 10000, guess: 9000 }
const SCREEN_MS = 3000
// How far a press can wander before it's a drag rather than a tap
const SLOP = 8
// How far a mouse or pen must move on the bare table before it's drawing, so
// a stray click doesn't leave a dot
const MARK_SLOP = 4
// Room left clear between the stage and a bar pinned to the top of the window
// or the nav floating at its bottom, when the stage is brought into view
const CLEAR = 12
// Where the stage remembers the piece on it, so coming back to the page (from
// a case study, say) finds the same one
const REMEMBER = "work-stage-piece"

function remember(item: CardItem | undefined) {
  try {
    sessionStorage.setItem(REMEMBER, item?.slug ?? "")
  } catch {
    // Storage off or full: it just won't be remembered
  }
}

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

// The caption's second half: "A simple calorie tracker." without its full stop,
// for the reference's "Macro · A simple calorie tracker"
const line = (item: CardItem) => item.subtitle.replace(/\.\s*$/, "")

// What the stage is and where it goes, for a screen reader
function stageLabel(item: CardItem) {
  const go =
    item.kind === "icons"
      ? `Download${item.price ? `, ${item.price.toLowerCase()}` : ""}`
      : item.kind === "app"
        ? "Visit site"
        : "Read case study"
  return `${item.company}: ${line(item)}. ${go}`
}

function dwellFor(item: CardItem | undefined, videoSeconds: number | undefined) {
  const art = item?.card
  if (art?.screens?.length) return (art.screens.length + 1) * SCREEN_MS - 1000
  if (art?.video) return clamp(videoSeconds ? videoSeconds * 1000 : VIDEO_MS.guess, VIDEO_MS.min, VIDEO_MS.max)
  return STILL_MS
}

// The part of the window not covered by a bar pinned to its top (like the
// lab's switcher) or the nav floating at its bottom, looked up when it's
// needed rather than assumed
function clearArea() {
  const x = window.innerWidth / 2
  const top = coveredBy(x, 1)?.getBoundingClientRect().bottom ?? 0
  const bottom = coveredBy(x, window.innerHeight - 24)?.getBoundingClientRect().top ?? window.innerHeight
  return { top: top + CLEAR, bottom: bottom - CLEAR }
}

// At least half of an element in the window, measured there and then (an
// IntersectionObserver hears of a scroll a frame later, and keyboard focus
// moving to a row can have just scrolled the page)
function halfInView(el: Element) {
  const r = el.getBoundingClientRect()
  return Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0) >= r.height / 2
}

// Whatever is pinned or floating over a point of the window, if anything
function coveredBy(x: number, y: number) {
  for (let el = document.elementFromPoint(x, y); el && el !== document.body; el = el.parentElement) {
    const { position } = getComputedStyle(el)
    if (position === "fixed" || position === "sticky") return el
  }
  return null
}

type Samples = { t: number; x: number }[]

type Gesture = {
  id: number
  x: number
  y: number
  // Pending until it's clearly sideways (a drag) or up and down (a scroll)
  kind: "pending" | "drag"
  samples: Samples
}

// A mouse or pen pressed on the bare table: a mark until it has moved far
// enough to be drawing
type Mark = { id: number; x: number; y: number; down: PointerEvent; drawing: boolean }

// Pixels a second over the last tenth of a second of a drag
function speedOf(samples: Samples) {
  if (!samples.length) return 0
  const last = samples[samples.length - 1]
  const first = samples.find((s) => last.t - s.t <= 100) ?? last
  const dt = (last.t - first.t) / 1000
  return dt > 0.008 ? (last.x - first.x) / dt : 0
}

// One piece on the strip. It's kept apart and memoised so that the caption
// changing, a hover or a press doesn't render every card on the strip again
// (at the moment of a click, when the push should start at once): a piece only
// renders again when it starts or stops playing.
const Slide = memo(function Slide({
  item,
  index,
  playing,
  slides,
}: {
  item: CardItem
  index: number
  playing: boolean
  slides: MutableRefObject<(HTMLDivElement | null)[]>
}) {
  return (
    <div
      ref={(el) => {
        slides.current[index] = el
      }}
      data-slide={index}
      className="absolute inset-0"
      // Only the first is showing until the engine takes over
      style={{ visibility: index === 0 ? "visible" : "hidden" }}
    >
      {/* Square corners: the frame rounds them, and two pieces side by side
          mid-push meet without a notch */}
      <StageCardFace
        item={item}
        playing={playing}
        sizes="(max-width: 1023px) 100vw, 540px"
        priority={index === 0}
        className="rounded-none"
      />
    </div>
  )
})

// The quiet round buttons beside the stage's main button, a touch smaller on
// the narrowest phones so the main button's words still fit on one line. Each
// answers to a thumb a little beyond its edge (to the middle of the gap to the
// next). They darken under a mouse only: on a phone a tap would leave them
// dark.
const control =
  "relative flex h-7 w-7 min-[360px]:h-8 min-[360px]:w-8 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors [-webkit-tap-highlight-color:transparent] before:absolute before:-inset-x-1 before:-inset-y-2 before:content-[''] [@media(hover:hover)]:hover:bg-muted [@media(hover:hover)]:hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"

// The Stage: one piece at a time, big, on a dotted table, with an index of
// everything, like the reference. The pieces push across inside the stage's frame
// every few seconds, each staying long enough for its motion to play through
// (pausing for a mouse, a finger, keyboard focus, a hidden tab or the stage
// being off screen), and the piece on stage plays once it has arrived. Swipe
// or drag the stage, use the arrow keys or the buttons, or point at a row of
// the index to bring that piece on. The stage itself is a link straight to the
// piece: it's already the big view, so there's nothing in between to open. A
// mouse or a pen can draw on the bare table around it.
export default function StageConcept({ items }: { items: CardItem[] }) {
  const n = items.length
  const router = useRouter()
  const tableRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const panelRef = useRef<HTMLAnchorElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const slideRefs = useRef<(HTMLDivElement | null)[]>([])
  const engineRef = useRef<StageEngine | null>(null)
  const itemsRef = useRef(items)
  itemsRef.current = items
  const widthRef = useRef(1)
  const gesture = useRef<Gesture | null>(null)
  const mark = useRef<Mark | null>(null)
  // A click that comes straight after a drag is the end of the drag, not a
  // click, and one at the end of a line drawn on the table isn't one either
  const suppressUntil = useRef(0)
  const drewAt = useRef(0)
  // Set while the stage changes in a way nobody needs telling about: moving
  // on by itself, or showing a row a mouse or keyboard focus is resting on
  // (the row itself is what gets read out)
  const quiet = useRef(false)
  // Each video's length in seconds, by piece, once it's known
  const lengths = useRef<(number | undefined)[]>([])
  const wheel = useRef({ active: false, offset: 0, timer: 0, samples: [] as Samples })

  const [current, setCurrent] = useState(0)
  const [dir, setDir] = useState<1 | -1>(1)
  // How many times the piece on stage has changed, which restarts the fade
  // on the button under it (even for a jump to a piece two rows on)
  const [turns, setTurns] = useState(0)
  // The piece at rest in the frame (null while the stage moves), the last one
  // that was, and a count of arrivals, which restarts the progress line
  const [settled, setSettled] = useState<number | null>(0)
  const [resting, setResting] = useState(0)
  const [cycle, setCycle] = useState(0)
  // What a screen reader is told when someone moves the stage
  const [said, setSaid] = useState<{ text: string; n: number } | null>(null)
  const [, setLengthsKnown] = useState(0)
  const [inView, setInView] = useState(false)
  const [tabVisible, setTabVisible] = useState(true)
  const [hovering, setHovering] = useState(false)
  const [holding, setHolding] = useState(false)
  const [keyboard, setKeyboard] = useState(false)
  const [paused, setPaused] = useState(false)
  const [appeared, setAppeared] = useState(false)
  const [risen, setRisen] = useState(false)
  const reduced = usePrefersReducedMotion()
  const doodles = useDoodles(tableRef, canvasRef)

  // ---- the engine --------------------------------------------------------

  useIsomorphicLayoutEffect(() => {
    const track = trackRef.current
    const frame = frameRef.current
    if (!track || !frame) return
    // Back on the page within the visit: the piece that was on the stage.
    // Read here rather than in the first render, so the page from the server
    // and the first render in the browser agree.
    let start = 0
    try {
      const at = itemsRef.current.findIndex((it) => it.slug === sessionStorage.getItem(REMEMBER))
      if (at > 0) start = at
    } catch {
      // Storage off: start from the first piece
    }
    const engine = new StageEngine(
      track,
      slideRefs.current.slice(0, n),
      {
        onTarget: (i, d) => {
          const say = !quiet.current
          const it = itemsRef.current[i]
          // The push is already under way: the caption, counter, button and
          // index catch up a frame or two later, rather than its first frames
          // waiting for them to render
          startTransition(() => {
            setCurrent(i)
            setDir(d)
            setTurns((t) => t + 1)
            if (say && it) setSaid((s) => ({ text: `${it.company}, ${i + 1} of ${n}`, n: (s?.n ?? 0) + 1 }))
          })
        },
        onSettle: (i) =>
          startTransition(() => {
            setSettled(i)
            if (i === null) return
            setResting(i)
            setCycle((c) => c + 1)
          }),
      },
      start,
    )
    if (start) {
      setCurrent(start)
      setSettled(start)
      setResting(start)
    }
    engine.setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    widthRef.current = frame.clientWidth
    engine.setWidth(widthRef.current)
    const ro = new ResizeObserver(([e]) => {
      widthRef.current = e.contentRect.width
      engine.setWidth(e.contentRect.width)
    })
    ro.observe(frame)
    engineRef.current = engine
    return () => {
      ro.disconnect()
      engine.destroy()
      engineRef.current = null
    }
  }, [n])

  useEffect(() => engineRef.current?.setReduced(reduced), [reduced])

  useEffect(() => remember(items[current]), [current, items])

  // Off to a piece from the index: coming back shows that one, even if it
  // never made it onto the stage (its button, or a click quicker than the
  // mouse's rest on its row)
  const rememberFromIndex = useCallback((i: number) => remember(itemsRef.current[i]), [])

  // On screen (at least half the stage), and the first time it comes into view
  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const seen = new IntersectionObserver(([e]) => setInView(e.intersectionRatio >= 0.5), {
      threshold: [0, 0.5, 1],
    })
    seen.observe(frame)
    const first = new IntersectionObserver(
      ([e]) => {
        if (e.intersectionRatio < 0.15) return
        setAppeared(true)
        first.disconnect()
      },
      { threshold: [0, 0.15] },
    )
    first.observe(frame)
    return () => {
      seen.disconnect()
      first.disconnect()
    }
  }, [])

  useEffect(() => {
    const update = () => setTabVisible(document.visibilityState === "visible")
    update()
    document.addEventListener("visibilitychange", update)
    return () => document.removeEventListener("visibilitychange", update)
  }, [])

  // How long each video is, read as it loads (media events don't bubble, but
  // they can be caught on their way down)
  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    const onMeta = (e: Event) => {
      const video = e.target as HTMLVideoElement
      const i = Number(video.closest<HTMLElement>("[data-slide]")?.dataset.slide)
      if (Number.isNaN(i) || !Number.isFinite(video.duration) || lengths.current[i] === video.duration) return
      lengths.current[i] = video.duration
      setLengthsKnown((k) => k + 1)
    }
    track.addEventListener("loadedmetadata", onMeta, true)
    return () => track.removeEventListener("loadedmetadata", onMeta, true)
  }, [])

  // Trackpads and mice that scroll sideways move the stage like a drag. Up and
  // down is left alone, so the page still scrolls.
  useEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const w = wheel.current
    const onWheel = (e: WheelEvent) => {
      const engine = engineRef.current
      if (!engine || (!w.active && Math.abs(e.deltaX) <= Math.abs(e.deltaY))) return
      e.preventDefault()
      if (!w.active) {
        engine.dragStart()
        w.active = true
        w.offset = 0
        w.samples = []
      }
      w.offset += e.deltaX * (e.deltaMode === 1 ? 16 : 1)
      engine.dragBy(w.offset)
      w.samples.push({ t: e.timeStamp, x: w.offset })
      if (w.samples.length > 12) w.samples.shift()
      window.clearTimeout(w.timer)
      w.timer = window.setTimeout(() => {
        w.active = false
        engine.release(speedOf(w.samples) / widthRef.current)
      }, 140)
    }
    panel.addEventListener("wheel", onWheel, { passive: false })
    return () => {
      panel.removeEventListener("wheel", onWheel)
      window.clearTimeout(w.timer)
    }
  }, [])

  // ---- pointers on the stage ---------------------------------------------

  const onPointerDown = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if ((e.pointerType === "mouse" && e.button !== 0) || gesture.current) return
    // A press doesn't stop a stage that's moving: it may be the start of a
    // scroll (which would leave the push to fall back halfway) or a tap. It
    // takes hold once it's clearly a sideways drag.
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, kind: "pending", samples: [] }
    setHolding(true)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLAnchorElement>) => {
    const g = gesture.current
    const engine = engineRef.current
    if (!g || g.id !== e.pointerId || !engine) return
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    if (g.kind === "pending") {
      if (Math.abs(dx) > SLOP && Math.abs(dx) > Math.abs(dy)) {
        g.kind = "drag"
        // Measured from here on, so the stage doesn't jump by the slop
        g.x += Math.sign(dx) * SLOP
        e.currentTarget.setPointerCapture(e.pointerId)
        engine.dragStart()
      } else if (Math.abs(dy) > 10) {
        // It's the page being scrolled (or, with a mouse, not a click)
        gesture.current = null
        setHolding(false)
        if (e.pointerType === "mouse") suppressUntil.current = performance.now() + 1000
        return
      } else return
    }
    // To the left is forwards
    const px = g.x - e.clientX
    engine.dragBy(px)
    g.samples.push({ t: e.timeStamp, x: px })
    if (g.samples.length > 12) g.samples.shift()
  }

  const endGesture = (e: React.PointerEvent<HTMLAnchorElement>, cancelled: boolean) => {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    gesture.current = null
    setHolding(false)
    if (g.kind !== "drag") return
    suppressUntil.current = performance.now() + 400
    engineRef.current?.release(cancelled ? 0 : speedOf(g.samples) / widthRef.current)
  }

  // Opens a piece by hand, for a tap that lands on one the link isn't (yet)
  // pointing at
  const open = (item: CardItem | undefined, newTab: boolean) => {
    if (!item) return
    const { href, external } = cardAction(item)
    if (external || newTab) {
      window.open(href, "_blank", "noopener,noreferrer")
      return
    }
    // Coming back shows this piece, not the one the push was heading for
    remember(item)
    router.push(href)
  }

  const onStageClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (performance.now() < suppressUntil.current) {
      e.preventDefault()
      return
    }
    // Tapped mid-push: the tap is for the piece that fills most of the frame,
    // which is the one on its way out until it's half gone, not the one the
    // link has moved on to. (Enter on the link always means what its label
    // says.)
    const engine = engineRef.current
    if (!engine || e.detail === 0) return
    const shown = engine.shown
    if (shown === engine.current) return
    e.preventDefault()
    open(itemsRef.current[shown], e.metaKey || e.ctrlKey || e.shiftKey)
  }

  // ---- drawing on the table ----------------------------------------------

  // A mouse or a pen on the bare table draws (a finger scrolls the page).
  // Not on a phone-sized screen, which has no table to speak of, nor the pens
  // to take a line back.
  const onTableDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch" || (e.pointerType === "mouse" && e.button !== 0) || mark.current) return
    if (!window.matchMedia("(min-width: 640px)").matches) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    mark.current = { id: e.pointerId, x: e.clientX, y: e.clientY, down: e.nativeEvent, drawing: false }
  }

  const onTableMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const m = mark.current
    if (!m || m.id !== e.pointerId) return
    if (!m.drawing) {
      if (Math.hypot(e.clientX - m.x, e.clientY - m.y) < MARK_SLOP) return
      m.drawing = true
      doodles.begin(m.down)
    }
    doodles.extend(e.nativeEvent)
  }

  const onTableUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const m = mark.current
    if (!m || m.id !== e.pointerId) return
    mark.current = null
    if (!m.drawing) return
    doodles.end()
    drewAt.current = performance.now()
  }

  // ---- keyboard and focus ------------------------------------------------

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return
    // Alt and the arrows is the browser's back and forward
    if (e.altKey || e.metaKey || e.ctrlKey) return
    e.preventDefault()
    engineRef.current?.next(e.key === "ArrowRight" ? 1 : -1)
  }

  // Keyboard focus anywhere in the stage or the index holds the stage still
  // (focus from a click or a tap doesn't count: that's what hover and holding
  // are for)
  const onFocusIn = (e: React.FocusEvent) => {
    if ((e.target as Element).matches(":focus-visible")) setKeyboard(true)
  }
  const onFocusOut = (e: React.FocusEvent<HTMLElement>) => {
    const next = e.relatedTarget as Node | null
    if (!next || !e.currentTarget.contains(next)) setKeyboard(false)
  }

  // ---- the index ---------------------------------------------------------

  // Brings a piece on, pushing the way the index runs: a row further down
  // comes in from the right, one further up from the left. A mouse or
  // keyboard focus resting on a row does this quietly (the row is what a
  // screen reader reads out), and only while the stage is in view: where the
  // index is below the stage rather than beside it, the stage can be up out
  // of sight, and changing it there would only lose the piece someone was
  // on. A tap says where the stage went, and brings it into view.
  const showFromIndex = useCallback((i: number, say = false) => {
    const engine = engineRef.current
    const frame = frameRef.current
    if (!engine || !frame || i === engine.current || (!say && !halfInView(frame))) return
    quiet.current = !say
    engine.show(i, i > engine.current ? 1 : -1)
    quiet.current = false
  }, [])

  // A tap on a row also brings the stage into view, if it's mostly out of
  // sight or its buttons are: the piece and its buttons between whatever is
  // pinned to the top of the window and the floating nav, in the middle if
  // they fit, and otherwise with the buttons just clear of the nav
  const tapFromIndex = useCallback(
    (i: number) => {
      showFromIndex(i, true)
      const frame = frameRef.current
      const actions = actionsRef.current
      if (!frame || !actions) return
      const { top, bottom } = clearArea()
      const f = frame.getBoundingClientRect()
      const a = actions.getBoundingClientRect()
      const seen = Math.min(f.bottom, bottom) - Math.max(f.top, top)
      if (seen >= f.height * 0.75 && a.top >= top && a.bottom <= bottom) return
      const height = a.bottom - f.top
      const room = bottom - top
      const to = height <= room ? top + (room - height) / 2 : bottom - height
      window.scrollBy({ top: f.top - to, behavior: reduced ? "auto" : "smooth" })
    },
    [showFromIndex, reduced],
  )

  const item = items[current]
  if (!item) return null

  const action = cardAction(item)
  const live = !reduced && appeared && inView && tabVisible && !paused
  // Moves on by itself only while nobody's looking at it closely
  const running = live && risen && settled !== null && !hovering && !holding && !keyboard && n > 1
  // The piece that was at rest carries on playing as it's pushed out, rather
  // than freezing or fading on its way, and stops once it's gone (see
  // stage.module.css); the one coming in starts when it arrives
  const playing = live ? (settled ?? resting) : null
  const dwell = dwellFor(items[resting], lengths.current[resting])

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Work"
      onKeyDown={onKeyDown}
      onFocus={onFocusIn}
      onBlur={onFocusOut}
      // A mouse on the stage, its caption and buttons, or the index holds it
      // still; on the bare table (which is the width of the page) it doesn't
      onPointerOver={(e) => {
        if (e.pointerType === "mouse") setHovering(Boolean((e.target as Element).closest("[data-hold]")))
      }}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHovering(false)}
      // The site's click sparks, but not at the end of a line drawn on the
      // table
      onClickCapture={(e) => {
        if (performance.now() - drewAt.current < 300) e.stopPropagation()
      }}
      className={cn(
        // Breaks out of the page's column: the table runs the whole width
        "relative isolate mx-[calc(50%_-_50vw)]",
        styles.layout,
      )}
    >
      {/* The table: a layer behind the stage, and on a wide screen behind
          the index too. What's drawn on it goes on the canvas. */}
      <div
        ref={tableRef}
        aria-hidden="true"
        onPointerDown={onTableDown}
        onPointerMove={onTableMove}
        onPointerUp={onTableUp}
        onPointerCancel={onTableUp}
        onLostPointerCapture={onTableUp}
        className={cn("-z-10 touch-pan-y border-y border-border", styles.table, dotGrid)}
      >
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      </div>

      <div data-hold className={styles.stageArea}>
        <div
          className={cn(!appeared ? styles.waiting : !risen && styles.rise)}
          onAnimationEnd={(e) => e.target === e.currentTarget && setRisen(true)}
        >
          <Link
            ref={panelRef}
            href={action.href}
            {...(action.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            draggable={false}
            aria-label={stageLabel(item)}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={(e) => endGesture(e, false)}
            onPointerCancel={(e) => endGesture(e, true)}
            onDragStart={(e) => e.preventDefault()}
            onClick={onStageClick}
            className={cn(
              "group relative block cursor-pointer touch-pan-y select-none rounded-[5.5%/4.4%] outline-none [-webkit-tap-highlight-color:transparent] [-webkit-touch-callout:none]",
              "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background",
              holding && "cursor-grabbing",
            )}
          >
            {/* A deeper shadow under a mouse, faded in rather than
                animating the shadow itself */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-0 shadow-[0_28px_60px_-28px_rgb(0_0_0/0.35)] transition-opacity duration-300 [@media(hover:hover)]:group-hover:opacity-100"
            />
            {/* The frame stays put; the pieces push across inside it */}
            <div
              ref={frameRef}
              className="relative aspect-[4/5] overflow-hidden rounded-[inherit] shadow-[0_0_0_1px_rgb(0_0_0/0.04),0_1px_2px_rgb(0_0_0/0.05),0_16px_40px_-20px_rgb(0_0_0/0.25)]"
              style={{ backgroundColor: CARD_BG }}
            >
              <div ref={trackRef} aria-hidden="true" className={cn("absolute inset-0 will-change-transform", styles.track)}>
                {items.map((it, i) => (
                  <Slide key={it.slug} item={it} index={i} playing={playing === i} slides={slideRefs} />
                ))}
              </div>
            </div>
          </Link>
        </div>

        {/* The progress line. Its animation is the timer: when it ends the
            stage moves on, so pausing it pauses the stage. */}
        <div
          className={cn("relative mt-3 h-0.5 rounded-full bg-foreground/10", !appeared ? styles.waiting : !risen && styles.riseLate)}
        >
          <span
            key={cycle}
            aria-hidden="true"
            className={cn(
              "absolute inset-0 rounded-full bg-foreground transition-opacity duration-300 motion-reduce:hidden",
              styles.progress,
              settled === null && "opacity-0",
            )}
            style={{ animationDuration: `${dwell}ms`, animationPlayState: running ? "running" : "paused" }}
            onAnimationEnd={() => {
              quiet.current = true
              engineRef.current?.next(1)
              quiet.current = false
            }}
          />
        </div>
      </div>

      <div data-hold className={cn(styles.info, !appeared ? styles.waiting : !risen && styles.riseLate)}>
        <div className="flex items-start justify-between gap-4">
          {/* Every caption is there, one on top of another, with only the
              current one showing: the space they take is the longest one's
              at this width, so nothing moves as they change and none is cut
              short */}
          <p className="grid min-w-0 text-sm leading-5">
            {items.map((it, i) => (
              <span
                key={it.slug}
                className={cn(
                  "[grid-area:1/1]",
                  i === current ? (dir > 0 ? styles.fromRight : styles.fromLeft) : "invisible",
                )}
              >
                {i === current && (
                  <span className="sr-only">
                    {i + 1} of {n}:{" "}
                  </span>
                )}
                <span className="font-medium text-foreground">{it.company}</span>
                <span className="text-muted-foreground"> · {line(it)}</span>
              </span>
            ))}
          </p>
          <p aria-hidden="true" className="shrink-0 text-xs leading-5 tabular-nums text-muted-foreground">
            <span className="relative inline-block overflow-hidden align-top text-foreground">
              <span key={current} className={cn("inline-block", dir > 0 ? styles.countUp : styles.countDown)}>
                {pad(current + 1)}
              </span>
            </span>
            {" / "}
            {pad(n)}
          </p>
        </div>

        <div ref={actionsRef} className="mt-3 flex items-center justify-between gap-3">
          {/* Swapping the animation's name restarts it without replacing the
              link, so keyboard focus stays on it */}
          <div className={turns % 2 ? styles.fadeInB : styles.fadeIn}>
            {/* Its colour changes with the piece (black for a site, green
                for a download) while it's faded out, so the change isn't
                animated: a colour fade would repaint it every frame for
                nothing */}
            <CardActionLink
              item={item}
              draggable={false}
              className={cn("whitespace-nowrap", settled === null && "transition-none")}
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? "Play" : "Pause"}
              className={cn(control, "motion-reduce:hidden")}
            >
              {paused ? (
                <Play aria-hidden="true" className="h-3 w-3 fill-current" />
              ) : (
                <Pause aria-hidden="true" className="h-3 w-3 fill-current" />
              )}
            </button>
            <button type="button" onClick={() => engineRef.current?.next(-1)} aria-label="Previous" className={control}>
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => engineRef.current?.next(1)} aria-label="Next" className={control}>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Where the stage went, read out when someone moves it, never when
            it moves on by itself */}
        <p aria-live="polite" aria-atomic="true" className="sr-only">
          {said && <span key={said.n}>{said.text}</span>}
        </p>
      </div>

      <div className={styles.tools}>
        <StageTools doodles={doodles} />
      </div>

      <StageIndex
        className={styles.index}
        items={items}
        current={current}
        onShow={showFromIndex}
        onTap={tapFromIndex}
        onGo={rememberFromIndex}
      />
    </div>
  )
}
