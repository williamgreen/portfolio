"use client"

import { startTransition, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import { Pencil, Trash2, Undo2, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { useDoodles } from "../doodles"
import { usePrefersReducedMotion } from "../table"
import { BoardCard, type CardEvents } from "./board-card"
import type { BoardItem } from "./board-card-face"
import { BoardEngine } from "./board-engine"
import BoardOpen, { type CardPlace } from "./board-open"
import {
  CARD_RATIO,
  LAYOUTS,
  layoutFor,
  loadPlaces,
  savePlaces,
  spotPoses,
  spotStack,
  type BoardLayout,
  type BoardSize,
} from "./layout"

// The board's surface: a step off the page, with a faint dotted grid, as a
// cutting mat or a notebook page. The dots sit in the middle of each 16px
// square, so the grid is even about the board's middle.
const SURFACE = cn(
  "bg-[#FAFAFA] dark:bg-[#111111]",
  "[background-image:radial-gradient(circle_at_center,rgb(0_0_0/0.11)_0.75px,transparent_1.25px)]",
  "dark:[background-image:radial-gradient(circle_at_center,rgb(255_255_255/0.09)_0.75px,transparent_1.25px)]",
  "[background-size:16px_16px] [background-position:center]",
)

// The widest a card is drawn, for picking image sizes: on the desktop
// column, which is 624px wide
const CARD_PX = Math.ceil(LAYOUTS.wide.card * 624)
const CARD_SHARES = { narrow: LAYOUTS.narrow.card, wide: LAYOUTS.wide.card }

// How far a pointer can move on a card (px) before it counts as moving it
// rather than tapping it
const SLOP: Record<string, number> = { mouse: 4, pen: 5, touch: 8 }
// How far a mouse or a pen has to move on the bare board before it starts a
// line, so a stray click leaves no mark
const DRAW_SLOP = 3
// A finger resting on a card this long, nearly still, picks it up. One that
// moves on before then is scrolling the page, and one that lets go is a tap.
const HOLD_MS = 200
// A finger that lets go of a card this soon, this close to where it landed,
// is a tap on it, even if it rested long enough to lift the card or wobbled
// a little on the way: a phone counts a press like that as a tap too
const TAP_MS = 450
const TAP_SLOP = 15
// A finger that lands this soon after the page last scrolled is catching the
// page as it glides, not reaching for a card: it neither picks one up nor
// opens it
const FLING_MS = 300
// A click this soon after a card was put down is the end of moving it, not
// a tap on it
const AFTER_MOVE_MS = 400
// A mouse resting on a card this long makes it the one that plays, so one
// passing over the board on its way somewhere doesn't start them all
const HOVER_MS = 100
// The cards arrive no sooner than this after the page loads: once the
// section they're in has faded in (see AnimateOnScroll)
const SETTLE_MS = 800
// How long the arrival takes, all the cards together (see BoardEngine.arrive)
const ARRIVAL_MS = 600
// Each card plays for this long, in turn
const TURN_MS = 4500
// How much of the board has to be on screen for the cards to arrive, and to
// play
const IN_VIEW = 1 / 3
// An arrow key moves a focused card this far (px); with Shift, further
const NUDGE = 16
const NUDGE_FAR = 64
// Where the cards are is saved this long after they stop moving
const SAVE_MS = 250
// Where the board keeps its drawing (in the browser, between visits)
const DOODLES_KEY = "work-board-doodles"

// A tool greys under a mouse. Only under a mouse: on a touch screen the hover
// sticks after a tap, and would leave the tool looking pressed.
const TOOL_HOVER = "[@media(hover:hover)]:hover:bg-black/[0.05] [@media(hover:hover)]:hover:text-foreground dark:[@media(hover:hover)]:hover:bg-white/10"

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

// A pointer pressed on a card
interface CardGesture {
  kind: "card"
  i: number
  type: string
  // Where it went down, on the screen and on the board, and when
  sx: number
  sy: number
  x0: number
  y0: number
  t0: number
  // Where it is now, on the board
  x: number
  y: number
  // The board's top left corner on the page, so the page can scroll under
  // a card that's being moved and the card stays under the pointer
  ox: number
  oy: number
  // A finger first has to show whether it means the card or the page.
  // Then it's holding the card, or it was the page's (it moved on before it
  // had rested long enough).
  state: "waiting" | "held" | "page"
  moved: boolean
  // The furthest it has been from where it went down (px), so a finger that
  // went off somewhere and came back isn't taken for a tap
  far: number
  // A finger that landed while the page was still gliding from a scroll
  fling: boolean
  timer: number
}

// A line on the bare board. A mouse or a pen only starts one once it has
// moved a little, from where it went down (start), so a stray click leaves
// no mark.
interface DrawGesture {
  kind: "draw"
  start: PointerEvent
  sx: number
  sy: number
  drawing: boolean
}

type Gesture = CardGesture | DrawGesture

// useDoodles draws a line from a pen as wide as it's pressed (1.5px, and 3px
// more at full pressure) and a line from anything else 3px wide. The board's
// lines are all 2px, so each one starts from a copy of the press that says
// it came from a pen pressed at a sixth of full pressure. (Only a line's
// first point sets its width; the rest are taken from the real events.)
function twoPx(e: PointerEvent) {
  return new PointerEvent(e.type, { clientX: e.clientX, clientY: e.clientY, pointerType: "pen", pressure: 1 / 6 })
}

// While a card is in hand, a finger moving anywhere on the board neither
// scrolls nor zooms the page under it (see pickUp)
function holdPage(e: TouchEvent) {
  if (e.cancelable) e.preventDefault()
}

// The homepage's work, laid around on a board the width of the page's
// column: four cards resting where they've been put, a little turned, with
// bare board round them to draw on.
//
// Every card can be picked up and thrown: with a mouse or a pen, by moving
// it; with a finger, by resting on it for a moment first, so a finger moving
// up or down over the board still scrolls the page. Let go, a card slides on,
// bounces softly off the board's edges and settles at a gentle turn; where
// they're left is kept for the rest of the visit. A click or a tap opens a
// card (BoardOpen). While the board is well on screen the cards play one at a
// time, in turn; the one under a mouse plays instead.
//
// Until the page's script runs, the cards are put in place by CSS, from the
// spots in layout.ts. Then the engine (board-engine.ts) takes over and moves
// them itself, frame by frame, without React; React only redraws a card when
// it starts or stops playing.
export default function Board({ items }: { items: BoardItem[] }) {
  const n = items.length
  const { narrow, wide } = LAYOUTS
  const outerRef = useRef<HTMLDivElement>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const toolbarRef = useRef<HTMLDivElement>(null)
  const drawButton = useRef<HTMLButtonElement>(null)
  const cardRefs = useRef<(HTMLLIElement | null)[]>([])
  const liftRefs = useRef<(HTMLDivElement | null)[]>([])
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([])
  const engineRef = useRef<BoardEngine | null>(null)
  const sizeRef = useRef<BoardSize | null>(null)
  const layoutRef = useRef<BoardLayout | null>(null)
  const gestures = useRef(new Map<number, Gesture>())
  // Clicks on a card before this time (performance.now ms) don't open it
  const quietUntil = useRef(0)
  // When the page last scrolled
  const lastScroll = useRef(-Infinity)
  const mountedAt = useRef(0)
  const arrivalStarted = useRef(false)
  const arrivalTimer = useRef(0)
  const arrivedTimer = useRef(0)
  // The card risen under the mouse
  const hovered = useRef<number | null>(null)
  const hoverTimer = useRef(0)
  const saveTimer = useRef(0)
  // For code that runs outside a render (pointer events, timers)
  const drawRef = useRef(false)
  const openRef = useRef<number | null>(null)
  // How many times a card has been opened, which tells one open view from
  // the next (even of the same card)
  const views = useRef(0)
  // The card the open card lingers over, back down (see BoardOpen's close),
  // and how to have it handed back at once
  const cover = useRef<{ i: number; end: () => void } | null>(null)

  const [arrived, setArrived] = useState(false)
  const [inView, setInView] = useState(false)
  const [tabShown, setTabShown] = useState(true)
  // Whose turn it is to play, and the card the mouse is resting on, which
  // plays instead
  const [turn, setTurn] = useState(0)
  const [hover, setHover] = useState<number | null>(null)
  const [holding, setHolding] = useState(false)
  // The card that's open, and the open view, which can stay a moment after
  // the card has closed, lingering over it (see BoardOpen's close)
  const [open, setOpen] = useState<number | null>(null)
  const [view, setView] = useState<{ i: number; n: number } | null>(null)
  const [drawMode, setDrawMode] = useState(false)
  const reduced = usePrefersReducedMotion()
  const doodles = useDoodles(listRef, canvasRef, DOODLES_KEY)
  const slugs = useMemo(() => items.map((item) => item.slug), [items])

  // ---- where the cards are kept ------------------------------------------------

  const save = () => {
    const engine = engineRef.current
    const size = sizeRef.current
    const layout = layoutRef.current
    if (engine && size && layout) savePlaces(layout, slugs, engine.poses(), engine.stack(), size)
  }

  // ---- the engine --------------------------------------------------------------

  useIsomorphicLayoutEffect(() => {
    const outer = outerRef.current
    const list = listRef.current
    if (!outer || !list) return
    mountedAt.current = performance.now()
    const reducedNow = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const engine = new BoardEngine(
      items.map((_, i) => ({ card: cardRefs.current[i]!, lift: liftRefs.current[i] })),
      {
        // A card someone moved has come to rest: where they all are is kept
        onRest: () => {
          window.clearTimeout(saveTimer.current)
          saveTimer.current = window.setTimeout(save, SAVE_MS)
        },
      },
    )
    engine.setReduced(reducedNow)
    engineRef.current = engine

    // Sizes come from CSS (they follow the window), read here and when the
    // board changes size, never while anything moves. The layout is chosen
    // by the board's width, as the CSS that placed the cards chose it.
    const fit = () => {
      const r = list.getBoundingClientRect()
      if (!r.width || !r.height) return
      const layout = layoutFor(outer.getBoundingClientRect().width)
      const cw = layout.card * r.width
      const size: BoardSize = { W: r.width, H: r.height, cw, ch: cw * CARD_RATIO }
      const prev = sizeRef.current
      const prevLayout = layoutRef.current
      if (prev && prevLayout === layout && prev.W === size.W && prev.H === size.H) return
      // An open card lingering over its card (see BoardOpen's close) lies
      // where that card was: it hands it back before the board changes
      cover.current?.end()
      // A card in hand stays under the pointer, wherever the board has moved
      for (const g of gestures.current.values()) {
        if (g.kind !== "card") continue
        g.ox = r.left + window.scrollX
        g.oy = r.top + window.scrollY
      }
      sizeRef.current = size
      layoutRef.current = layout
      engine.setSize(size)
      // First time, or the board has changed layout (a phone turned on its
      // side): the cards go where this layout has them, or where they were
      // left in it earlier in the visit
      if (prevLayout !== layout) {
        const saved = loadPlaces(layout, slugs, size)
        engine.setStack(saved?.stack ?? spotStack(layout))
        engine.place(saved?.poses ?? spotPoses(layout, size))
      }
    }
    fit()
    // Without motion there's no arrival: the cards are simply there
    if (reducedNow) {
      arrivalStarted.current = true
      engine.show()
      setArrived(true)
    }

    const ro = new ResizeObserver(fit)
    ro.observe(list)

    // While a finger holds a card, the page mustn't scroll under it. React's
    // touch listeners can't stop that (they're passive), so this one is
    // added by hand, and only to the cards: a swipe over the bare board never
    // waits for it.
    const holdStill = (e: TouchEvent) => {
      if (!e.cancelable) return
      for (const g of gestures.current.values()) {
        if (g.kind === "card" && g.state === "held") {
          e.preventDefault()
          return
        }
      }
    }
    const cardEls = cardRefs.current.slice()
    cardEls.forEach((el) => el?.addEventListener("touchmove", holdStill, { passive: false }))

    // A finger that lands on the bare board stays on it. The browser moves a
    // touch onto anything nearby that answers a tap, and on its own the bare
    // board answers none, so a dot or a line started near the drawing tools
    // would press Undo or Clear instead. This says it does (and does nothing
    // with it). The cards are in here too, so a finger just beside a card
    // still goes to the card.
    const answer = () => {}
    list.addEventListener("click", answer)

    const board = boardRef.current
    return () => {
      ro.disconnect()
      cardEls.forEach((el) => el?.removeEventListener("touchmove", holdStill))
      list.removeEventListener("click", answer)
      board?.removeEventListener("touchmove", holdPage)
      engine.destroy()
      engineRef.current = null
    }
    // The helpers above only read refs, so the first render's are as good as
    // any
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, slugs])

  useEffect(() => engineRef.current?.setReduced(reduced), [reduced])

  useEffect(
    () => () => {
      window.clearTimeout(arrivalTimer.current)
      window.clearTimeout(arrivedTimer.current)
      window.clearTimeout(hoverTimer.current)
      window.clearTimeout(saveTimer.current)
    },
    [],
  )

  // ---- arriving ------------------------------------------------------------------

  // The cards settle onto the board one after another, the top row first,
  // each row from the left
  const arrive = () => {
    const engine = engineRef.current
    const size = sizeRef.current
    if (arrivalStarted.current || !engine || !size) return
    arrivalStarted.current = true
    window.clearTimeout(arrivalTimer.current)
    const order = engine
      .poses()
      .map((p, i) => ({ i, row: p.y < size.H / 2 ? 0 : 1, x: p.x }))
      .sort((a, b) => a.row - b.row || a.x - b.x)
      .map((c) => c.i)
    engine.arrive(order)
    // Then the first card starts to play. (In a transition, like each turn
    // after it: React draws the card again in short slices rather than in
    // one go, so a frame that comes due meanwhile isn't held up for it.)
    arrivedTimer.current = window.setTimeout(() => startTransition(() => setArrived(true)), ARRIVAL_MS)
  }

  // The first time the board is well on screen: the cards arrive, once the
  // section has finished fading in
  const wantArrival = () => {
    if (arrivalStarted.current || arrivalTimer.current) return
    const wait = Math.max(0, SETTLE_MS - (performance.now() - mountedAt.current))
    arrivalTimer.current = window.setTimeout(() => {
      arrivalTimer.current = 0
      arrive()
    }, wait)
  }

  // Whether the board is well on screen, in a tab that's showing, and when
  // the page last scrolled
  useEffect(() => {
    const board = boardRef.current
    if (!board) return
    const io = new IntersectionObserver(
      ([e]) => {
        const seen = e.isIntersecting && e.intersectionRatio >= IN_VIEW - 0.01
        setInView(seen)
        if (seen) wantArrival()
      },
      { threshold: [0, IN_VIEW, 0.6, 1] },
    )
    io.observe(board)
    const onVisibility = () => setTabShown(document.visibilityState === "visible")
    onVisibility()
    document.addEventListener("visibilitychange", onVisibility)
    const onScroll = () => {
      lastScroll.current = performance.now()
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      io.disconnect()
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("scroll", onScroll)
    }
    // Once: the helpers it calls only read refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---- playing -------------------------------------------------------------------

  // One card plays at a time, and only while there's someone to see it and
  // nothing else is going on: not while a card is in hand or open (or the
  // open view is still going), and never with reduced motion
  const canPlay = !reduced && inView && tabShown && arrived && view === null && !holding
  const playing = canPlay ? (hover ?? turn) : null

  // Each card in turn, for TURN_MS. Not while the mouse rests on one: then
  // that one plays, for as long as it's there. A card with a video has its
  // turn timed again from when the video starts playing, so one that starts
  // late still plays for the whole turn: Macro's comes back round to its
  // still at the end of a turn, and cut short, it would stop part way
  // through its count.
  const turnStarted = useRef<(i: number) => void>(() => {})
  useEffect(() => {
    if (!canPlay || hover !== null) return
    const next = () => startTransition(() => setTurn((k) => (k + 1) % n))
    let t = window.setTimeout(next, TURN_MS)
    let started = false
    turnStarted.current = (i) => {
      if (i !== turn || started) return
      started = true
      window.clearTimeout(t)
      t = window.setTimeout(next, TURN_MS)
    }
    return () => {
      window.clearTimeout(t)
      turnStarted.current = () => {}
    }
  }, [canPlay, hover, turn, n])

  // The card under the mouse rises at once, and plays after a moment. (A
  // card the open card still lingers over rises once it's handed back.)
  const hoverOn = (i: number | null) => {
    if (hovered.current === i) return
    const engine = engineRef.current
    if (hovered.current !== null) engine?.setRise(hovered.current, false)
    hovered.current = i
    if (i !== null && cover.current?.i !== i) engine?.setRise(i, true)
    window.clearTimeout(hoverTimer.current)
    hoverTimer.current = window.setTimeout(() => startTransition(() => setHover(i)), HOVER_MS)
  }

  // ---- drawing -------------------------------------------------------------------

  const setDrawing = (on: boolean) => {
    drawRef.current = on
    setDrawMode(on)
  }

  // Escape puts the pen down, wherever focus is (unless a card is open: then
  // Escape closes that)
  useEffect(() => {
    if (!drawMode || open !== null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawing(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [drawMode, open])

  // Undo and Clear come and go. If the one with focus goes, focus moves to
  // Draw rather than dropping out of the page.
  const tool = (fn: () => void) => () => {
    const had = toolbarRef.current?.contains(document.activeElement)
    fn()
    if (!had) return
    requestAnimationFrame(() => {
      if (!toolbarRef.current?.contains(document.activeElement)) drawButton.current?.focus()
    })
  }

  // ---- opening a card ------------------------------------------------------------

  const openCard = (i: number) => {
    if (openRef.current !== null) return
    // Opened before the cards have arrived (by a screen reader, or voice
    // control): they arrive behind it, so it doesn't close onto a bare board
    arrive()
    openRef.current = i
    hoverOn(null)
    // React builds the open view in short slices, outside the tap, so the
    // frame the tap lands in isn't held up. (A new view: one still lingering
    // goes, and hands its card back.)
    const n = ++views.current
    startTransition(() => {
      setOpen(i)
      setView({ i, n })
    })
  }

  // Where a card lies on the board, on screen, for the open view
  const placeOf = (i: number): CardPlace | null => {
    const engine = engineRef.current
    const list = listRef.current
    const size = sizeRef.current
    if (!engine || !list || !size) return null
    const r = list.getBoundingClientRect()
    const d = engine.drawn(i)
    return { x: r.left + d.x, y: r.top + d.y, r: d.r, w: size.cw * d.s }
  }

  const closed = () => {
    const i = openRef.current
    openRef.current = null
    if (i !== null) buttonRefs.current[i]?.focus({ preventScroll: true })
    setOpen(null)
  }

  // The open view has gone (unless another has taken its place)
  const gone = (n: number) => setView((v) => (v?.n === n ? null : v))

  // ---- pointers ------------------------------------------------------------------

  const pickUp = (g: CardGesture, id: number, x: number, y: number, t: number) => {
    window.clearTimeout(g.timer)
    if (cover.current?.i === g.i) cover.current.end()
    g.state = "held"
    hoverOn(null)
    engineRef.current?.grab(g.i, x, y, t)
    const board = boardRef.current
    if (board) {
      // From here on the card goes wherever the pointer does, even off the
      // board
      try {
        board.setPointerCapture(id)
      } catch {
        // (The pointer has already gone)
      }
      board.setAttribute("data-holding", "")
      // Another finger landing on the board doesn't zoom or scroll the page
      // under the card either. (Not by turning the board's touch-action off:
      // each element's touch-action takes in its parents', so that would
      // restyle everything on the board, in the frame the card lifts.)
      board.addEventListener("touchmove", holdPage, { passive: false })
    }
    startTransition(() => setHolding(true))
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return
    const target = e.target as Element
    if (target.closest("[data-board-tools]")) return
    const board = boardRef.current
    const list = listRef.current
    if (!board || !list || !engineRef.current) return
    // A new press is never the end of the last move
    quietUntil.current = 0

    const cardEl = target.closest<HTMLElement>("[data-board-card]")
    if (cardEl) {
      // One card in hand at a time: another finger on a card leaves it be
      for (const g of gestures.current.values()) if (g.kind === "card") return
      const r = list.getBoundingClientRect()
      const ox = r.left + window.scrollX
      const oy = r.top + window.scrollY
      const x = e.pageX - ox
      const y = e.pageY - oy
      const g: CardGesture = {
        kind: "card",
        i: Number(cardEl.dataset.boardCard),
        type: e.pointerType,
        sx: e.clientX,
        sy: e.clientY,
        x0: x,
        y0: y,
        t0: e.timeStamp,
        x,
        y,
        ox,
        oy,
        state: "waiting",
        moved: false,
        far: 0,
        fling: e.pointerType === "touch" && performance.now() - lastScroll.current <= FLING_MS,
        timer: 0,
      }
      const id = e.pointerId
      gestures.current.set(id, g)
      // A finger resting on the card for a moment picks it up (unless it
      // landed to stop the page gliding on). A mouse or a pen picks it up
      // as soon as it moves.
      if (e.pointerType === "touch" && !g.fling) {
        g.timer = window.setTimeout(() => {
          if (g.state === "waiting" && gestures.current.get(id) === g) pickUp(g, id, g.x, g.y, performance.now())
        }, HOLD_MS)
      }
      return
    }

    // The bare board is for drawing: with a mouse or a pen, or with a finger
    // in Draw (otherwise a finger there scrolls the page). One line at a
    // time.
    if (e.pointerType === "touch" && !drawRef.current) return
    for (const g of gestures.current.values()) if (g.kind === "draw") return
    e.preventDefault()
    // Kept from the page like that, the press doesn't take focus off a card
    // (or a tool) the way a click anywhere else would, so it's done here: a
    // focus ring left round a card would sit over the drawing
    const focused = document.activeElement
    if (focused instanceof HTMLElement && board.contains(focused)) focused.blur()
    board.setPointerCapture(e.pointerId)
    const g: DrawGesture = { kind: "draw", start: e.nativeEvent, sx: e.clientX, sy: e.clientY, drawing: false }
    gestures.current.set(e.pointerId, g)
    // In Draw a tap leaves a dot; otherwise a line waits for a move
    if (drawRef.current) {
      g.drawing = true
      doodles.begin(twoPx(g.start))
    }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestures.current.get(e.pointerId)
    if (!g) {
      // Nothing pressed: with a mouse, the card under it rises and plays
      if (e.pointerType === "mouse" && e.buttons === 0) {
        const el = (e.target as Element).closest<HTMLElement>("[data-board-card]")
        hoverOn(el ? Number(el.dataset.boardCard) : null)
      }
      return
    }

    if (g.kind === "draw") {
      if (!g.drawing) {
        if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) <= DRAW_SLOP) return
        g.drawing = true
        doodles.begin(twoPx(g.start))
      }
      doodles.extend(e.nativeEvent)
      return
    }

    g.x = e.pageX - g.ox
    g.y = e.pageY - g.oy
    const away = Math.hypot(e.clientX - g.sx, e.clientY - g.sy)
    g.far = Math.max(g.far, away)
    const far = away > (SLOP[g.type] ?? 6)
    if (g.state === "waiting") {
      if (!far) return
      g.moved = true
      if (g.type === "touch") {
        // Moved on before resting: the page's (it scrolls, if this was up or
        // down), not the card's
        window.clearTimeout(g.timer)
        g.state = "page"
        return
      }
      // A mouse or a pen: picked up where it went down, then straight to
      // where it is now
      pickUp(g, e.pointerId, g.x0, g.y0, g.t0)
      engineRef.current?.drag(g.i, g.x, g.y, e.timeStamp)
      return
    }
    if (g.state !== "held") return
    if (far) g.moved = true
    engineRef.current?.drag(g.i, g.x, g.y, e.timeStamp)
  }

  const endGesture = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const g = gestures.current.get(e.pointerId)
    if (!g) return
    gestures.current.delete(e.pointerId)
    if (g.kind === "draw") {
      if (g.drawing) doodles.end()
      return
    }
    window.clearTimeout(g.timer)
    // A finger that let go soon, and never strayed far from where it landed,
    // tapped the card
    const tap =
      g.type === "touch" &&
      !cancelled &&
      !g.fling &&
      e.timeStamp - g.t0 < TAP_MS &&
      Math.max(g.far, Math.hypot(e.clientX - g.sx, e.clientY - g.sy)) <= TAP_SLOP
    const held = g.state === "held"
    if (held) {
      // Tapped, it goes back where it lay; otherwise it's thrown, or put
      // down if the browser took the pointer away
      if (tap) engineRef.current?.putBack(g.i)
      else engineRef.current?.release(g.i, e.timeStamp, cancelled)
      boardRef.current?.removeAttribute("data-holding")
      boardRef.current?.removeEventListener("touchmove", holdPage)
      startTransition(() => setHolding(false))
    }
    // If the tap rested long enough to lift the card, the board has its
    // pointer, so the click that follows doesn't reach the card: it's opened
    // from here (and that click ignored). If not, the browser's own click
    // opens it.
    if (tap) {
      if (held) {
        quietUntil.current = performance.now() + AFTER_MOVE_MS
        openCard(g.i)
      }
      return
    }
    // Anything else that was picked up, moved or caught the page gliding
    // wasn't a tap: a click that follows doesn't open the card
    if (held || g.moved || g.fling) quietUntil.current = performance.now() + AFTER_MOVE_MS
  }

  // A click that ends a move doesn't open the card. A click from the
  // keyboard (detail 0) always does.
  const onClickCapture = (e: React.MouseEvent) => {
    if (e.detail === 0 || !(e.target as Element).closest("[data-board-card]")) return
    if (performance.now() < quietUntil.current) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  // A finger held on a card long enough brings up the browser's menu for it;
  // while a card is in hand, it doesn't
  const onContextMenu = (e: React.MouseEvent) => {
    for (const g of gestures.current.values()) {
      if (g.kind === "card" && g.type !== "mouse") {
        e.preventDefault()
        return
      }
    }
  }

  // ---- the keyboard ----------------------------------------------------------------

  const onCardKey = (i: number, e: React.KeyboardEvent) => {
    const step = e.shiftKey ? NUDGE_FAR : NUDGE
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const move = moves[e.key]
    if (!move) return
    e.preventDefault()
    arrive()
    if (cover.current?.i === i) cover.current.end()
    engineRef.current?.nudge(i, move[0], move[1])
  }

  // What the cards call. Made once, so that a card only draws itself again
  // when its own props change; where they need this render's functions, they
  // reach them through a ref kept up to date after each render.
  const latest = useRef({ openCard, onCardKey, arrive })
  useIsomorphicLayoutEffect(() => {
    latest.current = { openCard, onCardKey, arrive }
  })
  const cardEvents = useMemo<CardEvents>(
    () => ({
      setCard: (i, el) => {
        cardRefs.current[i] = el
      },
      setLift: (i, el) => {
        liftRefs.current[i] = el
      },
      setButton: (i, el) => {
        buttonRefs.current[i] = el
      },
      open: (i) => latest.current.openCard(i),
      key: (i, e) => latest.current.onCardKey(i, e),
      focus: (i, e) => {
        // A card that gets focus before the cards have arrived brings them
        // in, so it isn't focused while out of sight
        latest.current.arrive()
        // Tabbed to, it comes to the top while it has focus, so its focus
        // ring is never under another card, then goes back where it was
        if ((e.target as Element).matches(":focus-visible")) engineRef.current?.raise(i, true)
      },
      blur: (i) => engineRef.current?.lower(i),
      started: (i) => turnStarted.current(i),
    }),
    [],
  )

  return (
    <div ref={outerRef} data-board className="[container:board/inline-size]">
      <div
        ref={boardRef}
        data-no-spark
        data-drawing={drawMode ? "" : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => endGesture(e, false)}
        onPointerCancel={(e) => endGesture(e, true)}
        // Taken away by the browser: put down where it is. (Only the board's
        // own: a card hands a finger over to the board when it's picked up,
        // and says so with one of these too.)
        onLostPointerCapture={(e) => {
          if (e.target === e.currentTarget) endGesture(e, true)
        }}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") hoverOn(null)
        }}
        onClickCapture={onClickCapture}
        onContextMenu={onContextMenu}
        className={cn(
          "group/board relative isolate select-none rounded-2xl border border-border",
          // The board's shape changes with its layout: taller on a phone
          "aspect-[var(--narrow-ratio)] [@container_board_(min-width:440px)]:aspect-[var(--wide-ratio)]",
          // A crosshair on the bare board, which a mouse draws on, and a hand
          // holding a card while one's in hand. Only where there's a pointer
          // to show: the cursor passes down to everything on the board, so
          // changing it restyles all of it, which a finger lifting a card
          // has no need of.
          "cursor-crosshair [@media(hover:hover)]:data-[holding]:cursor-grabbing",
          // In Draw, a finger on the board draws rather than scrolling the
          // page (and the cards let it through: see BoardCard)
          "data-[drawing]:touch-none",
          SURFACE,
        )}
        style={{ "--narrow-ratio": `1 / ${narrow.ratio}`, "--wide-ratio": `1 / ${wide.ratio}` } as CSSProperties}
      >
        {/* What's drawn goes on the board, under the cards. Its corners are
            the board's, so a line can't run out past them. */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full rounded-[15px]"
        />

        {/* The space the cards are placed in: the board inside its border.
            Its size is what the cards' places are shares of. The cards stack
            among themselves in here, however high a card that's been picked
            up again and again has risen, so they all stay under the tools. */}
        <ul ref={listRef} role="list" className="absolute inset-0 isolate [container-type:size]">
          {items.map((item, i) => {
            const nSpot = narrow.spots[i]
            const wSpot = wide.spots[i]
            if (!nSpot || !wSpot) return null
            return (
              <BoardCard
                key={item.slug}
                item={item}
                i={i}
                narrow={nSpot}
                wide={wSpot}
                cards={CARD_SHARES}
                playing={playing === i}
                width={CARD_PX}
                priority={i < 2}
                on={cardEvents}
              />
            )
          })}
        </ul>

        {/* The drawing tools, in the bare corner: Undo and Clear once
            there's something to take back, and Draw, for drawing with a
            finger (a mouse draws on the bare board without it) */}
        <div
          ref={toolbarRef}
          data-board-tools
          role="toolbar"
          aria-label="Drawing"
          onKeyDown={(e) => {
            // The arrow keys move along the tools, as in any toolbar
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
            const tools = Array.from(e.currentTarget.querySelectorAll("button"))
            const at = tools.indexOf(document.activeElement as HTMLButtonElement)
            if (at === -1) return
            e.preventDefault()
            tools[(at + (e.key === "ArrowRight" ? 1 : tools.length - 1)) % tools.length].focus()
          }}
          className={cn(
            "absolute bottom-2 right-2 z-10 flex cursor-auto items-center gap-0.5 rounded-full p-0.5",
            "bg-white/90 ring-1 ring-black/[0.08] dark:bg-neutral-900/90 dark:ring-white/10",
          )}
        >
          {doodles.canUndo && <Tool icon={Undo2} label="Undo" onClick={tool(doodles.undo)} />}
          {doodles.count > 0 && <Tool icon={Trash2} label="Clear the drawing" onClick={tool(doodles.clear)} />}
          <Tool
            icon={Pencil}
            label="Draw"
            pressed={drawMode}
            onClick={() => setDrawing(!drawMode)}
            buttonRef={drawButton}
          />
        </div>
      </div>

      {view && items[view.i] && (
        <BoardOpen
          key={view.n}
          item={items[view.i]}
          place={() => placeOf(view.i)}
          reduced={reduced}
          onLift={() => {
            // Taken up, it's put on top of the others, as a card that's been
            // picked up is: it comes back down on top of them, and as it
            // lingers there, it's that card, not one that was over it, that's
            // under the pointer
            engineRef.current?.setAway(view.i, true)
            engineRef.current?.raise(view.i)
            // And kept on top, as where the cards are is kept: a moment
            // later, as a card that's come to rest is (see onRest)
            window.clearTimeout(saveTimer.current)
            saveTimer.current = window.setTimeout(save, SAVE_MS)
          }}
          onCover={(end) => {
            cover.current = { i: view.i, end }
            engineRef.current?.setAway(view.i, false, true)
          }}
          onBack={() => {
            if (cover.current?.i === view.i) cover.current = null
            engineRef.current?.setAway(view.i, false)
            // The mouse came to rest on it while it was covered
            if (hovered.current === view.i) engineRef.current?.setRise(view.i, true)
          }}
          onClosed={closed}
          onGone={() => gone(view.n)}
        />
      )}
    </div>
  )
}

// A round, icon-only tool, named by its title (shown on hover) and its label
function Tool({
  icon: Icon,
  label,
  pressed,
  onClick,
  buttonRef,
}: {
  icon: LucideIcon
  label: string
  pressed?: boolean
  onClick: () => void
  buttonRef?: React.Ref<HTMLButtonElement>
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      className={cn(
        "relative flex h-7 w-7 items-center justify-center rounded-full outline-none transition-colors",
        // Under a finger it reaches further than it looks: a strip above and
        // below it, so it's 44px tall to aim at, and as wide as the gap to
        // the next tool, so a tap between two lands on one of them. The
        // tools at the ends reach out past them as far as above and below.
        "[@media(pointer:coarse)]:before:absolute [@media(pointer:coarse)]:before:-inset-x-px [@media(pointer:coarse)]:before:-inset-y-2 [@media(pointer:coarse)]:before:content-['']",
        "[@media(pointer:coarse)]:first:before:-left-2 [@media(pointer:coarse)]:last:before:-right-2",
        "focus-visible:ring-2 focus-visible:ring-ring",
        pressed ? "bg-foreground text-background" : cn("text-muted-foreground", TOOL_HOVER),
      )}
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
    </button>
  )
}
