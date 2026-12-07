"use client"

import { memo, startTransition, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react"
import { ArrowLeft, ArrowRight, Pencil } from "lucide-react"
import { cn } from "@/lib/utils"
import CardFace, { type CardItem } from "@/components/work/card-face"
import { CardActionLink, kindLabel } from "@/components/work/card-action"
import { useDoodles } from "@/components/work/doodles"
import { dotGrid, usePrefersReducedMotion } from "@/components/work/table"
import WorkViewer from "@/components/work/work-viewer"
import Scrubber from "./scrubber"
import { RibbonStrip } from "./strip"
import { THUMB_STEP, ribbonCss } from "./styles"
import { DrawToggle, Erasers, Inks, roundButton } from "./tools"

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

// If the strip is on screen as the page arrives, the cards wait this long to
// be dealt: the page's sections fade in and unblur over the first ~0.8s, and
// the deal shouldn't happen behind that (the fan waits the same)
const DEAL_AFTER_MS = 900
// The cards take about this long to slide in, and the one in the middle starts
// playing once they've arrived
const DEAL_MS = 1000
// How long until every face has finished sliding in, the last of `count`
// included: each slide takes 1100ms, after a head start of 75ms a place (see
// .rbn-intro in styles.ts)
const dealtInMs = (count: number) => 1100 + (count - 1) * 75 + 100
// How far a mouse or a pen must move on the bare table before it's drawing,
// so a click on the table leaves no dot (and is still a click)
const MARK_SLOP = 4

type ElRefs = MutableRefObject<(HTMLElement | null)[]>

// A press on the bare table that may become a line
type Mark = { id: number; x: number; y: number; down: PointerEvent; drawing: boolean }

// The work as one long strip of cards across a dotted table. It's an ordinary
// scroller, so it swipes, flings and snaps like any other on a phone or a
// trackpad; a mouse can drag it by its cards too. As cards travel along it
// they change: the one in the middle stands up straight and plays, the ones
// either side turn away and dim, so scrolling feels like riffling through a
// deck. Below it, the card in the middle says what it is and where it goes,
// and a row of tiny cards shows where you are. The table itself is for
// drawing on: a mouse or a pen draws on any bare part of it, and Draw sweeps
// the cards away so there's room to draw anywhere, with a finger too.
export default function RibbonConcept({ items }: { items: CardItem[] }) {
  const n = items.length
  const bandRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stripRef = useRef<HTMLDivElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const slotRefs = useRef<(HTMLElement | null)[]>([])
  const poseRefs = useRef<(HTMLElement | null)[]>([])
  const veilRefs = useRef<(HTMLElement | null)[]>([])
  const cardRefs = useRef<(HTMLElement | null)[]>([])
  const endSlotRef = useRef<HTMLDivElement>(null)
  const endPoseRef = useRef<HTMLDivElement>(null)
  const playheadRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<RibbonStrip | null>(null)
  // Whether the browser has scroll-driven animations, for CSS to pose the cards
  const nativeRef = useRef(false)
  const mark = useRef<Mark | null>(null)
  // Previous or Next moved the strip, and the card it lands on should be
  // announced (see below)
  const announceRef = useRef(false)

  const [center, setCenter] = useState(0)
  const [moving, setMoving] = useState(false)
  const [inView, setInView] = useState(false)
  // Ready: the page has had a moment to arrive. Dealt: the cards have started
  // sliding in. Arrived: they've finished, near enough for the one in the
  // middle to start playing. Dealt in: every one of them has stopped moving.
  const [ready, setReady] = useState(false)
  const [dealt, setDealt] = useState(false)
  const [arrived, setArrived] = useState(false)
  const [dealtIn, setDealtIn] = useState(false)
  // The pencil is out: the cards are off the table, and anything draws. At:
  // the card that was in the middle when it came out, which the cards'
  // sweep off and back on is timed from (see .rbn-intro in styles.ts).
  const [drawing, setDrawing] = useState(false)
  const [drawAt, setDrawAt] = useState(0)
  // A line is being drawn right now
  const [inking, setInking] = useState(false)
  const [viewer, setViewer] = useState<number | null>(null)
  const [announcement, setAnnouncement] = useState("")
  const reduced = usePrefersReducedMotion()
  const doodles = useDoodles(bandRef, canvasRef)
  const centerRef = useRef(center)
  centerRef.current = center
  const drawingRef = useRef(drawing)
  drawingRef.current = drawing

  // The caption's kind and line describe the card in the middle to screen
  // readers, along with its name
  const kindId = useId()
  const lineId = useId()
  const describedBy = `${kindId} ${lineId}`

  const css = useMemo(() => ribbonCss(n), [n])

  // ---- the strip ---------------------------------------------------------

  useIsomorphicLayoutEffect(() => {
    const strip = stripRef.current
    const band = bandRef.current
    if (!strip || !band) return
    const engine = new RibbonStrip(
      strip,
      slotRefs.current.slice(0, n) as HTMLElement[],
      poseRefs.current.slice(0, n),
      veilRefs.current.slice(0, n),
      playheadRef.current,
      (n - 1) * THUMB_STEP,
      { onCenter: setCenter, onMoving: setMoving },
    )
    engine.setEnd(endSlotRef.current, endPoseRef.current)
    nativeRef.current = CSS.supports("animation-timeline: view()") && CSS.supports("timeline-scope: --a")
    engine.setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    // The engine poses the cards until they've been dealt in (see below)
    band.setAttribute("data-rbn-js", "")
    engine.setJs(true)
    // On a wide screen the strip starts a card or two in, so there are cards
    // either side of the middle. This happens before the page is first drawn
    // in the browser, while the section is still faded out, so it doesn't
    // show as a jump.
    engine.jump(engine.startIndex())
    engineRef.current = engine
    return () => {
      engine.destroy()
      engineRef.current = null
      band.removeAttribute("data-rbn-js")
    }
  }, [n])

  useEffect(() => engineRef.current?.setReduced(reduced), [reduced])

  // Who poses the cards. Where the browser has scroll-driven animations, CSS
  // does, on the compositor, except while the cards' faces are sliding on or
  // off the table (being dealt, swept off for drawing, or dealt back after):
  // then the engine does. Chrome works out each sliding face's style again
  // every frame, and with the scroll-driven pose and veil animations on the
  // same card that costs several times as much, enough to drop frames as the
  // cards are dealt at page load. The engine's poses match CSS's to three
  // decimal places, and cost nothing while the strip is still. CSS takes
  // over again once the faces are all in place and the strip is at rest.
  const sliding = !dealtIn || drawing
  useEffect(() => {
    const band = bandRef.current
    const engine = engineRef.current
    if (!band || !engine) return
    if (sliding || !nativeRef.current) {
      band.setAttribute("data-rbn-js", "")
      engine.setJs(true)
      return
    }
    if (moving) return
    band.removeAttribute("data-rbn-js")
    // The engine's poses stay underneath for a couple of frames, in case the
    // animations take a frame to start (once running, they win over them)
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => engine.setJs(false))
    })
    return () => cancelAnimationFrame(raf)
  }, [sliding, moving])

  // Plays only while the strip is on screen: 40% of it or more. (Measured
  // from the ratio, not isIntersecting, which some browsers set for any
  // overlap at all.)
  useEffect(() => {
    const band = bandRef.current
    if (!band) return
    const io = new IntersectionObserver(([e]) => setInView(e.intersectionRatio >= 0.4), { threshold: 0.4 })
    io.observe(band)
    return () => io.disconnect()
  }, [])

  // Gives the page a moment to arrive before anything is dealt
  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), DEAL_AFTER_MS)
    return () => window.clearTimeout(t)
  }, [])

  // The first time the strip comes into view, the cards are dealt in
  useEffect(() => {
    if (inView && ready) setDealt(true)
  }, [inView, ready])

  // The cards are on the table, or on their way: dealt, and not swept off for
  // drawing. Each time that starts, they arrive a moment later.
  const onTable = dealt && !drawing
  useEffect(() => {
    if (!onTable) {
      setArrived(false)
      setDealtIn(false)
      return
    }
    const a = window.setTimeout(() => setArrived(true), reduced ? 0 : DEAL_MS)
    // Every face, the empty place at the end included
    const b = window.setTimeout(() => setDealtIn(true), reduced ? 0 : dealtInMs(n + 1))
    return () => {
      window.clearTimeout(a)
      window.clearTimeout(b)
    }
  }, [onTable, reduced, n])

  // Keyboard focus follows the strip: to the card it's heading for, so a
  // jump of several cards doesn't drag focus (and a screen reader) through
  // every card on the way, or else to the card in the middle
  useEffect(() => {
    const active = document.activeElement
    if (active && cardRefs.current.includes(active as HTMLElement)) {
      cardRefs.current[engineRef.current?.heading ?? center]?.focus({ preventScroll: true })
    }
  }, [center])

  // Previous and Next leave focus where it is, so once the strip has landed,
  // the card it landed on is announced. Everywhere else something already
  // says so: focus moving to the card, or the slider's value.
  useEffect(() => {
    if (moving || !announceRef.current) return
    announceRef.current = false
    const item = items[center]
    if (item) setAnnouncement(`${item.company}, ${kindLabel(item)}, ${center + 1} of ${n}`)
  }, [moving, center, items, n])

  // ---- input -------------------------------------------------------------

  // A tap on the card in the middle opens it, once the strip is at rest; on
  // any other card, or while the strip is still on its way somewhere, it
  // brings the card tapped to the middle. The sheet is built in a transition,
  // in short slices rather than all inside the tap, so the frame the tap
  // lands in isn't held up (as the Fan does).
  const pick = useCallback((i: number) => {
    const engine = engineRef.current
    if (!engine) return
    if (i === centerRef.current && engine.still) startTransition(() => setViewer(i))
    else engine.go(i)
  }, [])

  const go = useCallback((i: number) => engineRef.current?.go(i), [])
  const scrub = useCallback((f: number) => engineRef.current?.scrubTo(f), [])
  const scrubEnd = useCallback(() => engineRef.current?.scrubEnd(), [])

  const step = (delta: number) => {
    announceRef.current = true
    engineRef.current?.next(delta)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    const engine = engineRef.current
    if (!engine) return
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") engine.next(e.key === "ArrowRight" ? 1 : -1)
    else if (e.key === "Home") engine.go(0)
    else if (e.key === "End") engine.go(n - 1)
    else return
    e.preventDefault()
  }

  // ---- drawing on the table ----------------------------------------------

  // Takes the pencil out, or puts it away. Most of the band comes or goes
  // with it (the cards and their words go out of reach, the pens come and
  // go), so focus anywhere else in the band moves to the pencil first, rather
  // than being dropped when what it's on goes.
  const draw = useCallback((on: boolean) => {
    const active = document.activeElement
    if (active && active !== toggleRef.current && bandRef.current?.contains(active)) {
      toggleRef.current?.focus({ preventScroll: true })
    }
    if (on) setDrawAt(centerRef.current)
    setDrawing(on)
  }, [])

  // Escape puts the pencil away, wherever focus is
  useEffect(() => {
    if (!drawing) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") draw(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [drawing, draw])

  // A press on the bare table: the strip's top and bottom margins, the gaps
  // between cards, its empty ends, and everywhere round the words below. A
  // mouse or a pen draws there any time; a finger only with the pencil out
  // (otherwise it scrolls the strip, or the page). The cards themselves are
  // for dragging the strip, and the controls are controls.
  const onTablePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (mark.current || (e.pointerType === "mouse" && e.button !== 0)) return
    const pencil = drawingRef.current
    if (e.pointerType === "touch" && !pencil) return
    if ((e.target as Element).closest(".rbn-card, a, button, [role=slider]")) return
    // No text selection, and no mouse events from a finger that's drawing
    e.preventDefault()
    mark.current = { id: e.pointerId, x: e.clientX, y: e.clientY, down: e.nativeEvent, drawing: false }
    // With the pencil out a tap leaves a dot. Otherwise the line starts once
    // the pointer moves, so a click on the table leaves nothing behind.
    if (pencil) startLine(e)
  }

  const startLine = (e: React.PointerEvent<HTMLDivElement>) => {
    const m = mark.current
    if (!m) return
    m.drawing = true
    // From here on the line follows the pointer even off the band. (Not
    // before: a click that never moves stays a click on whatever it was on.)
    e.currentTarget.setPointerCapture(m.id)
    doodles.begin(m.down)
    setInking(true)
  }

  const onTablePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const m = mark.current
    if (!m || m.id !== e.pointerId) return
    if (!m.drawing) {
      if (Math.hypot(e.clientX - m.x, e.clientY - m.y) < MARK_SLOP) return
      startLine(e)
    }
    doodles.extend(e.nativeEvent)
  }

  const onTablePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const m = mark.current
    if (!m || m.id !== e.pointerId) return
    mark.current = null
    if (!m.drawing) return
    doodles.end()
    setInking(false)
  }

  const playingIndex = arrived && inView && !moving && viewer === null && !reduced && !drawing ? center : -1
  const current = items[center]

  return (
    <>
      <style href="lab-ribbon" precedence="medium">
        {css}
      </style>
      <div
        ref={bandRef}
        data-no-spark
        data-dealt={dealt ? "" : undefined}
        data-drawing={drawing ? "" : undefined}
        style={{ "--rbn-at": drawAt } as React.CSSProperties}
        role="group"
        aria-roledescription="carousel"
        aria-label="Work"
        onPointerDown={onTablePointerDown}
        onPointerMove={onTablePointerMove}
        onPointerUp={onTablePointerUp}
        onPointerCancel={onTablePointerUp}
        // Only the band's own hold on a pointer ending counts (a card's
        // lostpointercapture bubbles up here too)
        onLostPointerCapture={(e) => {
          if (e.target === e.currentTarget) onTablePointerUp(e)
        }}
        className={cn(
          // Full width, breaking out of the page's column: a band of table
          // across the page. Its own stacking context, for the drawing to
          // sit on the table under everything else.
          "rbn-band relative isolate mx-[calc(50%_-_50vw)] select-none border-y border-border",
          dotGrid,
        )}
      >
        {/* What's drawn goes on the table: under the cards and the words.
            Left out while there's nothing on it: a canvas on screen, even a
            blank one, makes every frame the page draws cost more to hand to
            the compositor (about 3ms a frame at a quarter of a laptop's
            speed, as the cards are dealt), and most visitors never draw. */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 -z-10 h-full w-full",
            !inking && doodles.count === 0 && "hidden",
          )}
        />

        <div
          ref={stripRef}
          // Out of reach while drawing, the cards being off the table (see
          // .rbn-strip in styles.ts)
          className="rbn-strip relative snap-x snap-mandatory overflow-x-auto overflow-y-hidden"
          onPointerDown={(e) =>
            engineRef.current?.pointerDown(
              e.nativeEvent,
              e.pointerType === "touch" || Boolean((e.target as Element).closest(".rbn-card")),
            )
          }
          onPointerMove={(e) => engineRef.current?.pointerMove(e.nativeEvent)}
          onPointerUp={(e) => engineRef.current?.pointerUp(e.nativeEvent, false)}
          onPointerCancel={(e) => engineRef.current?.pointerUp(e.nativeEvent, true)}
          // The click that ends a drag, or the tap that caught the strip as it
          // coasted, doesn't open or pick anything. Clicks from the keyboard
          // (Enter or Space on a card, which have no detail) always count.
          onClickCapture={(e) => {
            if (e.detail > 0 && engineRef.current?.consumeClick()) {
              e.preventDefault()
              e.stopPropagation()
            }
          }}
          onKeyDown={onKeyDown}
        >
          {/* Padded so the first and last cards can sit in the middle, and
              tall enough that turned cards and their shadows aren't clipped
              (the strip cuts off anything above or below it). A little less
              on a phone, where height is short. */}
          <div className="rbn-track flex w-max gap-[var(--gap)] px-[calc(50%_-_var(--card-w)/2)] pb-8 pt-6 sm:pb-10 sm:pt-10">
            {items.map((item, i) => (
              <RibbonCard
                key={item.slug}
                item={item}
                index={i}
                count={n}
                isCenter={i === center}
                playing={i === playingIndex}
                describedBy={describedBy}
                slotRefs={slotRefs}
                poseRefs={poseRefs}
                veilRefs={veilRefs}
                cardRefs={cardRefs}
                onPick={pick}
              />
            ))}
            <EndOfTable rank={n} slotRef={endSlotRef} poseRef={endPoseRef} onDraw={draw} />
          </div>
        </div>

        <div className="mx-auto max-w-2xl px-6 pb-5">
          <div className="grid">
            {/* What the card in the middle is. Faded out while drawing, with
                a word on what to do instead. */}
            <div
              inert={drawing}
              className={cn(
                "transition-opacity duration-200 [grid-area:1/1] motion-reduce:transition-none",
                drawing && "opacity-0",
              )}
            >
              {current && <Caption item={current} kindId={kindId} lineId={lineId} />}
            </div>
            {drawing && (
              // Rises once the caption has faded, rather than through it
              <p
                className="rbn-rise pt-1 text-sm text-muted-foreground [grid-area:1/1] sm:pt-3.5"
                style={{ animationDelay: "200ms" }}
              >
                Draw anywhere on the table
              </p>
            )}
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            {/* The scrubber, or while drawing, the pens in its place */}
            <div className="grid min-w-0 items-center">
              <div className={cn("[grid-area:1/1]", drawing && "invisible")}>
                <Scrubber
                  items={items}
                  index={center}
                  playheadRef={playheadRef}
                  onPick={go}
                  onScrub={scrub}
                  onScrubEnd={scrubEnd}
                />
              </div>
              {drawing && (
                <div className="[grid-area:1/1]">
                  <Inks doodles={doodles} />
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              {/* On a phone there's room for these only while drawing */}
              <Erasers doodles={doodles} className={drawing ? "flex" : "hidden sm:flex"} />
              {!drawing && (
                <div className="hidden items-center gap-2 sm:flex">
                  <StepButton label="Previous" disabled={center === 0} onClick={() => step(-1)}>
                    <ArrowLeft className="h-4 w-4" />
                  </StepButton>
                  <StepButton label="Next" disabled={center === n - 1} onClick={() => step(1)}>
                    <ArrowRight className="h-4 w-4" />
                  </StepButton>
                </div>
              )}
              <DrawToggle drawing={drawing} onToggle={() => draw(!drawing)} buttonRef={toggleRef} />
            </div>
          </div>
          <p className="sr-only" aria-live="polite">
            {announcement}
          </p>
        </div>
      </div>

      {viewer !== null && (
        <WorkViewer
          items={items}
          startIndex={viewer}
          onClose={(last) => {
            setViewer(null)
            engineRef.current?.go(last)
          }}
        />
      )}
    </>
  )
}

// One card in its slot. The slot stays put (snapping and the scroll-driven
// timeline are measured from it); inside it, the card takes its pose from
// where it is along the strip, lifts under a mouse, and its face slides in
// once (and off and back again for drawing).
const RibbonCard = memo(function RibbonCard({
  item,
  index,
  count,
  isCenter,
  playing,
  describedBy,
  slotRefs,
  poseRefs,
  veilRefs,
  cardRefs,
  onPick,
}: {
  item: CardItem
  index: number
  count: number
  isCenter: boolean
  playing: boolean
  describedBy: string
  slotRefs: ElRefs
  poseRefs: ElRefs
  veilRefs: ElRefs
  cardRefs: ElRefs
  onPick: (i: number) => void
}) {
  return (
    <div
      ref={(el) => {
        slotRefs.current[index] = el
      }}
      role="group"
      aria-roledescription="slide"
      aria-label={`${index + 1} of ${count}`}
      className="rbn-item w-[var(--card-w)] shrink-0 snap-center"
      style={{ "--rbn-rank": index } as React.CSSProperties}
    >
      <div
        ref={(el) => {
          poseRefs.current[index] = el
        }}
        className="rbn-pose"
      >
        <button
          ref={(el) => {
            cardRefs.current[index] = el
          }}
          type="button"
          // Only the card in the middle is a tab stop; the arrow keys move
          // along the strip from there
          tabIndex={isCenter ? 0 : -1}
          aria-label={isCenter ? `Open ${item.company}` : `Show ${item.company}`}
          aria-describedby={isCenter ? describedBy : undefined}
          onClick={() => onPick(index)}
          className={cn(
            // Its focus ring is drawn round the face (see .rbn-card in
            // styles.ts), so it arrives with the face as the cards are dealt
            "rbn-card block w-full rounded-[5.5%/4.4%]",
            // The card in the middle opens; any other comes to the middle
            isCenter ? "cursor-zoom-in" : "cursor-pointer",
          )}
        >
          {/* What slides in when the cards are dealt: the face, inside the
              button. The button itself never leaves its place, so whatever
              brings it into view (keyboard focus, a screen reader) doesn't
              scroll the strip after a card that hasn't arrived yet. */}
          <div className="rbn-intro relative rounded-[inherit]">
            <CardFace
              item={item}
              playing={playing}
              sizes="(max-width: 640px) 72vw, 340px"
              priority={index < 2}
              className="shadow-[0_0_0_1px_rgb(0_0_0/0.04),0_1px_2px_rgb(0_0_0/0.05),0_14px_34px_-14px_rgb(0_0_0/0.3)]"
            />
            {/* Dims the card away from the middle: a veil of the table's own
                colour laid over it. Fading the card itself would let the
                dots show through it. */}
            <span
              ref={(el) => {
                veilRefs.current[index] = el
              }}
              aria-hidden="true"
              className="rbn-veil pointer-events-none absolute inset-0 rounded-[inherit] bg-background opacity-0"
            />
          </div>
        </button>
      </div>
    </div>
  )
})

// The end of the strip. Past the last card the band would otherwise be half
// bare table, so the strip ends with an empty place at the table instead: a
// dashed outline asking to be drawn in. It's bare table to a mouse or a pen,
// which can draw straight across it, and a click or a tap on it takes the
// pencil out. It's posed like the cards, but it isn't one: nothing snaps to
// it, it can never come to the middle, and it adds nothing to the strip's
// length (its negative margin hands its room back). Its words sit in its top
// left corner, the side that shows when it only peeks in at the edge of the
// screen (on a tablet, say). On a phone the strip ends just past the last
// card, so there it isn't needed.
const EndOfTable = memo(function EndOfTable({
  rank,
  slotRef,
  poseRef,
  onDraw,
}: {
  rank: number
  slotRef: React.Ref<HTMLDivElement>
  poseRef: React.Ref<HTMLDivElement>
  onDraw: (on: boolean) => void
}) {
  return (
    <div
      ref={slotRef}
      aria-hidden="true"
      className="rbn-end -mr-[calc(var(--card-w)_+_var(--gap))] hidden w-[var(--card-w)] shrink-0 sm:block"
      style={{ "--rbn-rank": rank } as React.CSSProperties}
    >
      <div ref={poseRef} className="rbn-pose">
        <div className="rbn-intro rounded-[5.5%/4.4%]">
          <div
            onClick={() => onDraw(true)}
            className="flex aspect-[4/5] flex-col items-start gap-2 rounded-[inherit] border border-dashed border-foreground/20 p-[9%] text-xs leading-snug text-muted-foreground"
          >
            <Pencil className="h-4 w-4" />
            <span>
              Draw on
              <br />
              the table
            </span>
          </div>
        </div>
      </div>
    </div>
  )
})

// What the card in the middle is, and where it leads. It changes with a small
// fade and rise as each card arrives in the middle. On a phone it's stacked,
// so nothing is cut short even on the narrowest screen: the name and what it
// is, the line about it (two lines if it needs them), then the button. On
// anything wider the button sits beside the name and the line. Its height is
// fixed either way, so nothing below it moves as the cards change.
const Caption = memo(function Caption({ item, kindId, lineId }: { item: CardItem; kindId: string; lineId: string }) {
  return (
    <div className="h-[112px] sm:h-12">
      <div
        key={item.slug}
        className="flex h-full flex-col items-start sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:content-center sm:items-center sm:gap-x-4"
      >
        <p className="rbn-rise w-full truncate font-medium sm:col-start-1 sm:row-start-1">
          {item.company}
          <span id={kindId} className="ml-2 text-xs font-normal text-muted-foreground">
            {kindLabel(item)}
          </span>
        </p>
        <p
          id={lineId}
          className="rbn-rise mt-1 line-clamp-2 h-10 w-full text-sm text-muted-foreground sm:col-start-1 sm:row-start-2 sm:mt-0 sm:h-auto sm:line-clamp-1"
          style={{ animationDelay: "40ms" }}
        >
          {item.subtitle}
        </p>
        <div
          className="rbn-rise mt-3 flex sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:mt-0"
          style={{ animationDelay: "60ms" }}
        >
          <CardActionLink item={item} draggable={false} />
        </div>
      </div>
    </div>
  )
})

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      // aria-disabled rather than disabled, so focus stays on the button when
      // it reaches the end of the strip
      aria-disabled={disabled}
      onClick={() => {
        if (!disabled) onClick()
      }}
      className={cn(roundButton, disabled ? "cursor-default opacity-40" : "[@media(hover:hover)]:hover:text-foreground")}
    >
      {children}
    </button>
  )
}
