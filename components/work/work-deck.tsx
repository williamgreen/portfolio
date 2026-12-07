"use client"

import { startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { Check, Pencil, Trash2, Undo2 } from "lucide-react"
import { cn } from "@/lib/utils"
import CardFace, { type CardItem } from "./card-face"
import { CardActionLink, kindLabel } from "./card-action"
import { DeckEngine } from "./deck-engine"
import { HOME_DOODLES_KEY, INKS, useDoodles } from "./doodles"
import { dotGrid, usePrefersReducedMotion } from "./table"
import WorkViewer from "./work-viewer"

const AUTO_MS = 5000
// A press this soon after the deck moved on by itself was aimed at the card
// that was in front before: a finger or a mouse already on its way to it
// when the deck moved. By then the new card is all but in place.
const AUTO_GRACE_MS = 400
// If the table is on screen as the page arrives, the cards wait this long to
// be dealt: the sections fade in over the first ~0.8s, and the deal shouldn't
// happen behind that fade or compete with the page loading
const DEAL_AFTER_MS = 900
// How far a press can wander before it's a drag rather than a tap (fingers
// are less steady than a mouse)
const SLOP = { touch: 10, mouse: 6 }
// How far a mouse or pen must move on the bare table before it's drawing, so
// a stray click doesn't leave a dot
const MARK_SLOP = 4
// A click this soon after a drag is the end of the drag, not a tap
const DRAG_CLICK_MS = 400

// A pencil, tip at the bottom left, for drawing on the table with a mouse
const PENCIL_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="white" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>',
)}") 2 22, crosshair`

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

type Gesture = {
  id: number
  // pending: pressed, not yet a drag; drag: turning the deck; mark: a mouse
  // or pen pressed on bare table, not yet moved far enough to be drawing;
  // draw: drawing
  kind: "pending" | "drag" | "mark" | "draw"
  x: number
  y: number
  start: number
  samples: { t: number; p: number }[]
  // The press a mark started with, for the line to start from
  down?: PointerEvent
}

// Cards per second over the last tenth of a second of a drag
function velocityOf(samples: Gesture["samples"]) {
  const last = samples[samples.length - 1]
  const first = samples.find((s) => last.t - s.t <= 100) ?? last
  const dt = (last.t - first.t) / 1000
  return dt > 0.008 ? (last.p - first.p) / dt : 0
}

// The homepage's work: every card fanned out across a dotted table, like a
// hand of cards. Drag, swipe or scroll sideways to turn the fan; tap a card to
// bring it to the front, and tap the front card to open it. The card at the
// front plays (its video, its screens, its icon); the rest hold still. The
// table itself is for doodling on.
export default function WorkDeck({ items }: { items: CardItem[] }) {
  const n = items.length
  const tableRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([])
  const engineRef = useRef<DeckEngine | null>(null)
  const gesture = useRef<Gesture | null>(null)
  // Clicks before this time are the end of a drag, not taps
  const suppressUntil = useRef(0)
  const wheel = useRef<{ axis: "x" | "y" | null; active: boolean; pos: number; timer: number }>({
    axis: null,
    active: false,
    pos: 0,
    timer: 0,
  })
  // Pointers pressed on the table right now. The deck never moves on by
  // itself under a finger, on a card or on the caption's button alike.
  const presses = useRef(new Set<number>())
  // The last time the deck moved on by itself, and the card it moved on from
  const autoStep = useRef<{ from: number; at: number } | null>(null)
  // The card the current press was aimed at, if it came just as the deck
  // moved on by itself
  const aimed = useRef<number | null>(null)
  // Lets the caption move on, once a press would no longer count as aimed
  const holdTimer = useRef(0)

  const [focus, setFocus] = useState(0)
  const [settled, setSettled] = useState<number | null>(null)
  const [viewer, setViewer] = useState<number | null>(null)
  const [drawMode, setDrawMode] = useState(false)
  const [inView, setInView] = useState(false)
  const [ready, setReady] = useState(false)
  const [dealt, setDealt] = useState(false)
  // Once someone has taken hold of the deck (dragged it, tapped a card,
  // scrolled it sideways, or moved keyboard focus into it) it stops moving
  // on by itself
  const [taken, setTaken] = useState(false)
  const [hovering, setHovering] = useState(false)
  const [pageVisible, setPageVisible] = useState(true)
  // While the deck moves on by itself, the caption stays on the card it's
  // leaving for as long as a press would still count as aimed at that card,
  // so its button never changes under a finger on its way to it
  const [held, setHeld] = useState<number | null>(null)
  const reduced = usePrefersReducedMotion()
  // The homepage and its lab copy share one table, so they share a drawing
  const doodles = useDoodles(tableRef, canvasRef, HOME_DOODLES_KEY)

  // ---- the engine --------------------------------------------------------

  const measure = useCallback(() => {
    const table = tableRef.current
    const card = cardRefs.current[0]
    if (!table || !card) return null
    return {
      cardW: card.offsetWidth,
      cardH: card.offsetHeight,
      tableW: table.clientWidth,
      tableH: table.clientHeight,
      centerY: card.offsetTop + card.offsetHeight / 2,
    }
  }, [])

  useIsomorphicLayoutEffect(() => {
    const reducedNow = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const engine = new DeckEngine(
      cardRefs.current.slice(0, n),
      { onFocus: setFocus, onSettle: setSettled },
      reducedNow ? "fan" : "pile",
    )
    engine.setReduced(reducedNow)
    const m = measure()
    if (m) engine.setMetrics(m)
    engineRef.current = engine
    if (reducedNow) setDealt(true)

    const ro = new ResizeObserver(() => {
      const m = measure()
      if (m) engine.setMetrics(m)
    })
    if (tableRef.current) ro.observe(tableRef.current)
    return () => {
      ro.disconnect()
      engine.destroy()
      engineRef.current = null
    }
  }, [n, measure])

  useEffect(() => engineRef.current?.setReduced(reduced), [reduced])

  // Gives the page a moment to arrive before anything is dealt
  useEffect(() => {
    const t = window.setTimeout(() => setReady(true), DEAL_AFTER_MS)
    return () => window.clearTimeout(t)
  }, [])

  // Deals the cards out the first time the table comes into view
  useEffect(() => {
    const table = tableRef.current
    if (!table) return
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.3 })
    io.observe(table)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!inView || !ready || dealt) return
    engineRef.current?.setLayout("fan", { stagger: true })
    setDealt(true)
  }, [inView, ready, dealt])

  // Timers keep running in a hidden tab while animation frames don't, so
  // the deck holds still there rather than saving up moves for your return
  useEffect(() => {
    const update = () => setPageVisible(document.visibilityState === "visible")
    update()
    document.addEventListener("visibilitychange", update)
    return () => document.removeEventListener("visibilitychange", update)
  }, [])

  // Moves on by itself while it's on screen and nobody has taken hold of it,
  // and only ever from rest
  useEffect(() => {
    if (!inView || !dealt || taken || hovering || reduced || drawMode || viewer !== null || !pageVisible || n < 2) return
    const t = window.setInterval(() => {
      const engine = engineRef.current
      if (!engine?.resting || presses.current.size > 0) return
      const from = engine.front
      autoStep.current = { from, at: performance.now() }
      setHeld(from)
      window.clearTimeout(holdTimer.current)
      holdTimer.current = window.setTimeout(() => setHeld(null), AUTO_GRACE_MS)
      engine.next(1)
    }, AUTO_MS)
    return () => window.clearInterval(t)
  }, [inView, dealt, taken, hovering, reduced, drawMode, viewer, pageVisible, n])

  // A caption held while the deck was taken back to its card lets go once
  // the deck is at rest there
  useEffect(() => {
    if (settled !== null) setHeld(null)
  }, [settled])

  useEffect(() => () => window.clearTimeout(holdTimer.current), [])

  // Drawing mode tidies the cards into a pile in the corner, out of the way
  useEffect(() => {
    if (!dealt) return
    engineRef.current?.setLayout(drawMode ? "tidy" : "fan", { stagger: true })
  }, [drawMode, dealt])

  // Keyboard focus follows the front card as the arrow keys turn the deck
  useEffect(() => {
    const active = document.activeElement
    if (active && cardRefs.current.includes(active as HTMLButtonElement)) {
      cardRefs.current[focus]?.focus({ preventScroll: true })
    }
  }, [focus])

  // Trackpads and mice that scroll sideways turn the deck too. Up and down is
  // left alone, so the page still scrolls. Each scroll gesture is one or the
  // other, decided by its first movement, so a wobbly diagonal swipe doesn't
  // end up split between the deck and the page.
  useEffect(() => {
    const table = tableRef.current
    if (!table) return
    const onWheel = (e: WheelEvent) => {
      const engine = engineRef.current
      if (!engine || drawMode) return
      const w = wheel.current
      if (!w.axis) w.axis = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? "x" : "y"
      window.clearTimeout(w.timer)
      w.timer = window.setTimeout(() => {
        w.axis = null
        if (w.active) {
          w.active = false
          engineRef.current?.release(0)
        }
      }, 140)
      if (w.axis !== "x") return
      e.preventDefault()
      setTaken(true)
      if (!w.active) {
        engine.dragStart()
        w.active = true
        w.pos = engine.position
      }
      w.pos += (e.deltaX * (e.deltaMode === 1 ? 16 : 1)) / engine.stepPx
      engine.dragTo(w.pos)
    }
    table.addEventListener("wheel", onWheel, { passive: false })
    return () => table.removeEventListener("wheel", onWheel)
  }, [drawMode])

  // ---- pointers ----------------------------------------------------------

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return
    const engine = engineRef.current
    if (!engine) return
    // Held still while pressed, wherever the press is (a press that turns
    // out to be the page scrolling lets go, and it carries on)
    presses.current.add(e.pointerId)
    const target = e.target as Element
    // A press on a card or on the caption's button just after the deck moved
    // on by itself was aimed at the card that was in front, so the deck goes
    // back to it. The caption, still showing that card, stays on it until
    // the deck is back. (A press on the bare table, to scroll the page or to
    // draw, lets the deck carry on.)
    const auto = autoStep.current
    autoStep.current = null
    aimed.current = null
    if (auto && performance.now() - auto.at < AUTO_GRACE_MS && target.closest("[data-card], [data-deck-action]")) {
      aimed.current = auto.from
      window.clearTimeout(holdTimer.current)
      engine.goTo(engine.positionOf(auto.from))
    }
    if (target.closest("[data-deck-ui]")) return
    // One gesture at a time: a second finger is ignored while the first is
    // turning the deck or drawing (it would otherwise strand the first one's
    // drag); if the first was only resting there, the new one takes over
    const held = gesture.current
    if (held && (held.kind === "drag" || held.kind === "draw")) return
    suppressUntil.current = 0
    const onCard = Boolean(target.closest("[data-card]"))
    // With a mouse or a pen the empty table is always for drawing; with a
    // finger, only in drawing mode (otherwise a swipe anywhere turns the fan)
    const draw = drawMode ? !onCard : e.pointerType !== "touch" && !onCard
    if (draw) {
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      // In drawing mode a press makes a dot; otherwise it's only a line once
      // it moves, so a stray click leaves nothing behind
      gesture.current = {
        id: e.pointerId,
        kind: drawMode ? "draw" : "mark",
        x: e.clientX,
        y: e.clientY,
        start: 0,
        samples: [],
        down: e.nativeEvent,
      }
      if (drawMode) doodles.begin(e.nativeEvent)
      return
    }
    if (drawMode) return // a tap on the tidy pile: the click puts the cards back
    gesture.current = {
      id: e.pointerId,
      kind: "pending",
      x: e.clientX,
      y: e.clientY,
      start: engine.position,
      samples: [{ t: e.timeStamp, p: engine.position }],
    }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current
    const engine = engineRef.current
    if (!engine) return
    if (!g || g.id !== e.pointerId) {
      // A mouse resting on the front card tilts it towards the pointer
      if (e.pointerType === "mouse" && !drawMode) {
        const card = (e.target as Element).closest("[data-card]")
        const table = tableRef.current
        if (card && card === cardRefs.current[focus] && table) {
          const r = table.getBoundingClientRect()
          const m = measure()
          if (m) engine.setTilt((e.clientX - r.left - r.width / 2) / m.cardW, (e.clientY - r.top - m.centerY) / m.cardH)
        } else {
          engine.setTilt(0, 0)
        }
      }
      return
    }
    if (g.kind === "draw") {
      doodles.extend(e.nativeEvent)
      return
    }
    if (g.kind === "mark") {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < MARK_SLOP) return
      g.kind = "draw"
      if (g.down) doodles.begin(g.down)
      doodles.extend(e.nativeEvent)
      return
    }
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    if (g.kind === "pending") {
      const slop = e.pointerType === "touch" ? SLOP.touch : SLOP.mouse
      if (Math.abs(dx) > slop && Math.abs(dx) > Math.abs(dy)) {
        g.kind = "drag"
        // Measured from here on, so the deck doesn't jump by the slop, and
        // picked up where it is now: it may still have been moving when the
        // press began
        g.x += Math.sign(dx) * slop
        g.start = engine.position
        g.samples = [{ t: e.timeStamp, p: g.start }]
        e.currentTarget.setPointerCapture(e.pointerId)
        engine.dragStart()
        engine.setTilt(0, 0)
        setTaken(true)
        // From here the caption follows the cards under the finger
        aimed.current = null
        window.clearTimeout(holdTimer.current)
        setHeld(null)
      } else if (Math.abs(dy) > 10) {
        gesture.current = null // it's a scroll
        return
      } else return
    }
    const p = g.start - (e.clientX - g.x) / engine.stepPx
    engine.dragTo(p)
    g.samples.push({ t: e.timeStamp, p })
    if (g.samples.length > 12) g.samples.shift()
  }

  const endGesture = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const g = gesture.current
    if (!g || g.id !== e.pointerId) return
    gesture.current = null
    if (g.kind === "draw") doodles.end()
    if (g.kind === "drag") {
      suppressUntil.current = performance.now() + DRAG_CLICK_MS
      engineRef.current?.release(cancelled ? 0 : velocityOf(g.samples), g.start)
    }
  }

  // Whether a point is over the front of the deck, where the front card sits
  const onFront = (clientX: number) => {
    const table = tableRef.current
    const m = measure()
    if (!table || !m) return false
    const r = table.getBoundingClientRect()
    return Math.abs(clientX - (r.left + r.width / 2)) < m.cardW / 2
  }

  // Opens a piece in the sheet. React builds the sheet in short slices
  // rather than all at once inside the tap, so the frame the tap lands in
  // isn't held up; the sheet only starts to slide up once it's built.
  const open = (i: number) => startTransition(() => setViewer(i))

  const onCardClick = (i: number, e: React.MouseEvent) => {
    const wasAimed = aimed.current
    aimed.current = null
    // The click at the end of a drag isn't a tap. Clicks from the keyboard
    // (Enter or Space, which have no detail) always count.
    if (e.detail !== 0 && performance.now() < suppressUntil.current) return
    const engine = engineRef.current
    if (!engine) return
    setTaken(true)
    if (drawMode) {
      setDrawMode(false)
      return
    }
    // A tap on the front of the deck as it moved on by itself: whichever
    // card was under the finger by then, it was aimed at the one that was in
    // front, which the deck has gone back to
    if (wasAimed !== null && e.detail !== 0 && onFront(e.clientX)) {
      open(wasAimed)
      return
    }
    if (engine.positionOf(i) === Math.round(engine.target)) open(i)
    else engine.goTo(engine.positionOf(i))
  }

  // On a card: the arrows turn the deck, Home and End go to the first and
  // last card
  const onKeyDown = (e: React.KeyboardEvent) => {
    const engine = engineRef.current
    if (!engine || drawMode || !(e.target as Element).closest("[data-card]")) return
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault()
      setTaken(true)
      engine.next(e.key === "ArrowRight" ? 1 : -1)
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault()
      setTaken(true)
      engine.goTo(engine.positionOf(e.key === "Home" ? 0 : n - 1))
    }
  }

  const front = items[held ?? focus]
  const tidy = drawMode

  return (
    <>
      <div
        ref={tableRef}
        data-no-spark
        role="group"
        aria-roledescription="carousel"
        aria-label="Work"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => {
          presses.current.delete(e.pointerId)
          endGesture(e, false)
        }}
        onPointerCancel={(e) => {
          presses.current.delete(e.pointerId)
          // A press that took the deck back to the card it had just left, and
          // then turned out to be the page scrolling, wasn't aimed at that
          // card after all: the deck carries on to the next one
          if (aimed.current !== null) {
            aimed.current = null
            setHeld(null)
            engineRef.current?.next(1)
          }
          endGesture(e, true)
        }}
        // Only the table's own hold on a pointer ending counts: when a drag
        // starts, the card under a finger hands its hold over to the table,
        // and that card's lostpointercapture bubbles up here too
        onLostPointerCapture={(e) => {
          if (e.target === e.currentTarget) endGesture(e, true)
        }}
        onFocus={() => setTaken(true)}
        onPointerLeave={(e) => {
          if (e.pointerType !== "mouse") return
          // A mouse let go of off the table never says so here
          presses.current.delete(e.pointerId)
          engineRef.current?.setTilt(0, 0)
          engineRef.current?.setHover(null)
        }}
        onKeyDown={onKeyDown}
        className={cn(
          // Full width, breaking out of the page's column: a band of table
          // across the page, with room for the fan to spread
          "relative isolate mx-[calc(50%_-_50vw)] select-none overflow-hidden border-y border-border",
          // The cards' width, and the fan's height in card widths: room for
          // the cards and for the ones at the sides, which sit lower round
          // the arc (on a phone only their neighbours are on screen). On a
          // short screen, such as a phone on its side, the cards shrink so
          // the whole table still fits.
          "[--card-w:clamp(150px,min(58vw,calc((100svh_-_160px)/1.68)),300px)] [--fan-h:1.46] sm:[--fan-h:1.68]",
          "h-[calc(52px_+_var(--card-w)*var(--fan-h)_+_76px)]",
          drawMode ? "touch-none" : "touch-pan-y",
          dotGrid,
        )}
        style={{ cursor: PENCIL_CURSOR }}
      >
        {/* What you draw goes on the table, under the cards */}
        <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />

        {/* Drawing tools, top left; how to use it, top right. First in the
            tab order, as it's first on screen. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[200]">
          <div className="mx-auto flex h-[52px] max-w-2xl items-center justify-between gap-3 px-6">
            <div data-deck-ui className="pointer-events-auto flex items-center gap-1 rounded-full border border-border bg-background/90 p-1 shadow-sm">
              <button
                type="button"
                onClick={() => {
                  setTaken(true)
                  setDrawMode((d) => !d)
                }}
                aria-label={drawMode ? "Done drawing" : "Draw on the table"}
                className={cn(
                  "flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors",
                  drawMode ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {drawMode ? <Check className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
                {drawMode ? "Done" : "Draw"}
              </button>
              {(drawMode || doodles.count > 0) &&
                INKS.map((ink) => (
                  <button
                    key={ink.id}
                    type="button"
                    onClick={() => doodles.setInk(ink.id)}
                    aria-label={`${ink.label} pen`}
                    aria-pressed={doodles.ink === ink.id}
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-muted",
                      !drawMode && "hidden sm:flex",
                    )}
                  >
                    <span
                      className={cn(
                        "block h-3.5 w-3.5 rounded-full transition-transform",
                        ink.color === null && "bg-foreground",
                        doodles.ink === ink.id ? "scale-110 ring-2 ring-foreground/20 ring-offset-1 ring-offset-background" : "scale-90",
                      )}
                      style={ink.color ? { backgroundColor: ink.color } : undefined}
                    />
                  </button>
                ))}
              {doodles.canUndo && (
                <button
                  type="button"
                  onClick={doodles.undo}
                  aria-label="Undo"
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                    !drawMode && "hidden sm:flex",
                  )}
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
              )}
              {/* Rubs out everything at once; undo brings it back */}
              {doodles.count > 0 && (
                <button
                  type="button"
                  onClick={doodles.clear}
                  aria-label="Rub out the drawing"
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                    !drawMode && "hidden sm:flex",
                  )}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {/* What to do depends on what you're holding rather than the
                screen's width: a mouse or pen draws on the bare table, while
                a finger turns the fan there, even on a tablet, and only
                draws once Draw is on. On a phone the drawing tools need the
                room while they're out. */}
            <p className="hidden text-xs text-muted-foreground sm:[@media(pointer:fine)]:block">
              {drawMode ? "Draw anywhere · Click the pile to put it back" : "Drag the cards · Draw on the table"}
            </p>
            {drawMode ? (
              <p className="hidden text-xs text-muted-foreground sm:[@media(pointer:coarse)]:block">
                Draw anywhere · Tap the pile to put it back
              </p>
            ) : (
              <p className="text-xs text-muted-foreground sm:[@media(pointer:fine)]:hidden">Swipe the cards</p>
            )}
          </div>
        </div>

        {/* The cards. They sit in the middle and the engine moves them. */}
        {items.map((item, i) => {
          const isFront = i === focus
          return (
            <button
              key={item.slug}
              ref={(el) => {
                cardRefs.current[i] = el
              }}
              type="button"
              data-card
              tabIndex={isFront && !tidy ? 0 : -1}
              aria-label={
                isFront
                  ? `${item.company}, ${i + 1} of ${n}: ${item.subtitle} Open`
                  : `Show ${item.company}, ${i + 1} of ${n}`
              }
              onClick={(e) => onCardClick(i, e)}
              // Stacked in deck order until the engine takes over
              style={{ zIndex: n - i }}
              // A mouse on a card holds the deck still (the table is the whole
              // width of the page, so anywhere on it would be too often)
              onPointerEnter={(e) => {
                if (e.pointerType !== "mouse") return
                setHovering(true)
                if (!gesture.current) engineRef.current?.setHover(isFront ? null : i)
              }}
              onPointerLeave={(e) => {
                if (e.pointerType !== "mouse") return
                setHovering(false)
                engineRef.current?.setHover(null)
              }}
              className={cn(
                "absolute left-1/2 top-[calc(52px_+_var(--card-w)*0.05)] w-[var(--card-w)] -ml-[calc(var(--card-w)/2)] rounded-[5.5%/4.4%] will-change-transform",
                "cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background",
              )}
            >
              <CardFace
                item={item}
                playing={!reduced && !tidy && viewer === null && inView && settled === i}
                sizes="(max-width: 640px) 58vw, 300px"
                priority={i === 0}
                className="shadow-[0_0_0_1px_rgb(0_0_0/0.04),0_1px_2px_rgb(0_0_0/0.05),0_14px_34px_-14px_rgb(0_0_0/0.3)]"
              />
            </button>
          )
        })}

        {/* What the front card is, and where it goes */}
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 z-[200] transition-opacity duration-300",
            tidy ? "opacity-0" : "opacity-100",
          )}
        >
          <div className="mx-auto flex h-[76px] max-w-2xl items-center justify-between gap-4 px-6">
            {front && (
              <div key={front.slug} className="min-w-0 motion-safe:animate-[caption-in_400ms_cubic-bezier(0.22,1,0.36,1)]">
                <p className="truncate font-medium">
                  {front.company}
                  {/* On a phone the button already says what sort of thing it is */}
                  <span className="ml-2 hidden text-xs font-normal text-muted-foreground sm:inline">{kindLabel(front)}</span>
                </p>
                <p className="line-clamp-2 text-sm text-muted-foreground sm:line-clamp-1">{front.subtitle}</p>
              </div>
            )}
            {front && (
              <div data-deck-ui data-deck-action className={cn("shrink-0", !tidy && "pointer-events-auto")}>
                <CardActionLink item={front} tabIndex={tidy ? -1 : undefined} draggable={false} />
              </div>
            )}
          </div>
        </div>
      </div>

      {viewer !== null && (
        <WorkViewer
          items={items}
          startIndex={viewer}
          onClose={(last) => {
            setViewer(null)
            const engine = engineRef.current
            if (engine) engine.goTo(engine.positionOf(last))
          }}
        />
      )}
    </>
  )
}
