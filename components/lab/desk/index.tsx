"use client"

import { startTransition, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react"
import { Check, LayoutGrid, Pencil, Shuffle, Trash2, Undo2, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { type CardItem } from "@/components/work/card-face"
import { INKS, useDoodles } from "@/components/work/doodles"
import { dotGrid, usePrefersReducedMotion } from "@/components/work/table"
import WorkViewer from "@/components/work/work-viewer"
import { DeskCard, type CardEvents } from "./desk-card"
import { DeskEngine } from "./desk-engine"
import {
  composedPoses,
  deskClass,
  dropOrder,
  isIcon,
  pilePoses,
  stackOrder,
  tidyPoses,
  type DeskSize,
  type Pose,
} from "./layout"

const TAG = 16 // how far an icon pack's tag hangs below its card
// How far a pointer can move on a card before it counts as moving it rather
// than tapping it
const SLOP: Record<string, number> = { mouse: 4, pen: 5, touch: 8 }
// How far a mouse has to move on the bare table before it starts drawing
// (outside Draw), so a stray click leaves no mark
const DRAW_SLOP = 3
// A finger resting on a card this long picks it up: as long as a long press
// takes anywhere else, so a thumb that rests a moment before scrolling on
// scrolls the page rather than moving a card
const HOLD_MS = 400
// ...and one held still much longer than that, then let go, was a pick-up
// that changed its mind, not a tap, so it doesn't open the card
const LONG_PRESS_MS = 650
// A finger that lands this soon after the page last scrolled is catching a
// fling, not reaching for a card, so resting there doesn't pick one up
const FLING_MS = 300
// A mouse resting on a card this long makes it the one that plays
const HOVER_MS = 140
// The drop-in waits this long after the page loads, so it doesn't land while
// the section itself is still fading in
const SETTLE_MS = 700
// A desk with this much of the table under its tools on the first screen
// (px) has its cards dropped in once the page has settled, rather than
// sitting there empty at the bottom of it
const ON_SCREEN = 48
// A card that's come to rest waits this long before it starts playing, so
// starting its video doesn't land in the same frame as its last move
const REST_MS = 150

// A pencil, tip at the bottom left, for drawing on the table with a mouse
const PENCIL_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="white" stroke="black" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/></svg>',
)}") 2 22, crosshair`

// A tool greys under a mouse. Only under a mouse: on a touch screen the hover
// sticks after a tap, and would leave the tool looking pressed.
const TOOL_HOVER = "[@media(hover:hover)]:hover:bg-muted [@media(hover:hover)]:hover:text-foreground"

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

// What the cards are in: the composed mess (or one of Scatter's), the tidy
// grid, or wherever people have put them. A resize keeps the first two exact
// and moves the third in proportion, unless the desk changes shape (a phone
// turned on its side), when the cards go back into the composed mess.
type Arrangement = { kind: "composed"; variant: number } | { kind: "tidy" } | { kind: "free" }

interface CardGesture {
  kind: "card"
  i: number
  type: string
  // Where it went down, on the screen and on the table, and when
  sx: number
  sy: number
  x0: number
  y0: number
  t0: number
  // Where it is now, on the table
  x: number
  y: number
  // The table's top left corner on the page, so the page can scroll mid-drag
  ox: number
  oy: number
  // A finger first has to show whether it means the card or the page; then
  // it's holding the card, or scrolling the page
  state: "waiting" | "held" | "page"
  moved: boolean
  timer: number
}

// A line on the bare table. Outside Draw it waits until the pointer has moved
// a little before it starts, from where the pointer went down (start), so a
// stray click leaves no mark.
interface DrawGesture {
  kind: "draw"
  start: PointerEvent
  sx: number
  sy: number
  drawing: boolean
}

// A press on the cards piled up in the corner while drawing on a phone: a tap
// puts them back, a drag draws
interface PileGesture {
  kind: "pile"
  start: PointerEvent
  sx: number
  sy: number
}

// A finger on the table before the cards have dropped in. If it lets go
// without the page taking it over to scroll, it was a tap, which drops them in.
interface WakeGesture {
  kind: "wake"
}

type Gesture = CardGesture | DrawGesture | PileGesture | WakeGesture

// Where the cards were before they were piled up for drawing
interface Stash {
  arrangement: Arrangement
  poses: Pose[]
  size: DeskSize
  stack: number[]
}

// Poses on one desk moved to the same places, in proportion, on a desk of
// another size (the engine then keeps each card wholly on the table)
function proportional(poses: Pose[], from: DeskSize, to: DeskSize): Pose[] {
  const kx = to.W / Math.max(1, from.W)
  const ky = (to.H - to.top) / Math.max(1, from.H - from.top)
  return poses.map((p) => ({ ...p, x: p.x * kx, y: to.top + (p.y - from.top) * ky }))
}

function sameSize(a: DeskSize, b: DeskSize) {
  return (
    a.W === b.W &&
    a.H === b.H &&
    a.top === b.top &&
    a.cards.every((c, i) => c.w === b.cards[i]?.w && c.h === b.cards[i]?.h)
  )
}

// The work strewn across a desk. Pick any card up and throw it: it lifts,
// comes to the top, swings a little round the point you're holding it by,
// and slides to a stop when you let go, bouncing off the table's edges. Tap a
// card to open it. The card last picked up plays (with a mouse, the one under
// it). Tidy sorts them into a grid, Scatter throws them back into a mess, and
// Draw is for doodling on the table round them.
//
// On a phone the desk is also part of the page that scrolls, so a finger on
// a card has to show which it means: moving up or down first scrolls the
// page, as it would anywhere else; moving sideways first, or resting on the
// card for a moment, picks the card up.
export default function DeskConcept({ items }: { items: CardItem[] }) {
  const n = items.length
  const tableRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stripRef = useRef<HTMLDivElement>(null)
  const cardRefs = useRef<(HTMLDivElement | null)[]>([])
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([])
  const shadowRefs = useRef<(HTMLDivElement | null)[]>([])
  const tagRefs = useRef<(HTMLAnchorElement | null)[]>([])
  const engineRef = useRef<DeskEngine | null>(null)
  const sizeRef = useRef<DeskSize | null>(null)
  const arrangement = useRef<Arrangement>({ kind: "composed", variant: 0 })
  const stash = useRef<Stash | null>(null)
  const scatters = useRef(0)
  const gestures = useRef(new Map<number, Gesture>())
  // Clicks that end a drag don't open anything
  const suppressUntil = useRef(0)
  // The card picked up last, which starts playing once it's come to rest
  const pending = useRef<number | null>(null)
  const hoverTimer = useRef(0)
  // Where the mouse last let go of a card
  const letGo = useRef<{ x: number; y: number } | null>(null)
  const restTimer = useRef(0)
  const landTimer = useRef(0)
  const dropTimer = useRef(0)
  const dropStarted = useRef(false)
  const mountedAt = useRef(0)
  // When the page last scrolled (performance.now ms)
  const lastScroll = useRef(-Infinity)
  // Drawing, for code that runs outside a render (resizes, timers)
  const drawRef = useRef(false)
  // Whether the open piece was opened from the desk, so focus can come back to
  // the card for the piece it was closed on
  const openedFromDesk = useRef(false)
  const refocusCard = useRef<number | null>(null)
  const toolbarRef = useRef<HTMLDivElement>(null)
  const drawButton = useRef<HTMLButtonElement>(null)
  const doneButton = useRef<HTMLButtonElement>(null)
  // Draw and Done swap places when drawing starts and stops. If one of them
  // had focus, it moves to the other rather than dropping out of the page.
  const refocus = useRef<"draw" | "done" | null>(null)

  // The first piece that isn't an icon pack starts on top of the pile, and
  // plays first
  const [active, setActive] = useState(() => Math.max(0, items.findIndex((item) => !isIcon(item))))
  const [inView, setInView] = useState(false)
  const [landed, setLanded] = useState(false)
  const [viewer, setViewer] = useState<number | null>(null)
  const [drawMode, setDrawMode] = useState(false)
  // The cards are piled up in the corner while someone draws on a phone
  const [piled, setPiled] = useState(false)
  const reduced = usePrefersReducedMotion()
  const doodles = useDoodles(tableRef, canvasRef)
  const helpId = useId()

  // Stacked as the wide composition has them until the engine knows the
  // table's shape. They're hidden until then, so this only has to agree
  // between the server and the first render.
  const firstZ = useMemo(() => {
    const z = new Array<number>(n).fill(1)
    stackOrder(items).forEach((i, k) => (z[i] = k + 1))
    return z
  }, [items, n])

  // ---- where the cards go ----------------------------------------------------

  // Where the cards belong on a desk of this size: in the pile, while someone
  // draws on a phone; otherwise wherever their arrangement puts them
  const homePoses = (size: DeskSize, engine: DeskEngine): Pose[] => {
    if (stash.current) return pilePoses(items, size, stash.current.stack).poses
    const arr = arrangement.current
    if (arr.kind === "tidy") return tidyPoses(items, size).poses
    if (arr.kind === "composed") return composedPoses(items, size, arr.variant)
    return engine.targets()
  }

  // Where cards laid out on one desk go on a desk of another size, and how
  // they stack there. A desk of another shape (a phone turned on its side)
  // has its own composition: cards people had moved go back into it.
  const rearrange = (from: { poses: Pose[]; size: DeskSize; stack: number[] }, size: DeskSize) => {
    const cls = deskClass(size)
    const reshaped = deskClass(from.size) !== cls
    if (arrangement.current.kind === "free" && reshaped) arrangement.current = { kind: "composed", variant: 0 }
    const arr = arrangement.current
    if (arr.kind === "composed") {
      return { poses: composedPoses(items, size, arr.variant), stack: reshaped ? stackOrder(items, cls) : from.stack }
    }
    if (arr.kind === "tidy") return { poses: tidyPoses(items, size).poses, stack: from.stack }
    return { poses: proportional(from.poses, from.size, size), stack: from.stack }
  }

  // The first time the desk comes into view: the cards drop onto it, from the
  // top of the desk down
  const drop = () => {
    const engine = engineRef.current
    const size = sizeRef.current
    if (!engine || !size || dropStarted.current) return
    dropStarted.current = true
    window.clearTimeout(dropTimer.current)
    const poses = homePoses(size, engine)
    engine.dropIn(poses, dropOrder(poses, engine.stack(), size))
  }

  // Drops the cards in as soon as the section has settled
  const wantDrop = () => {
    if (dropStarted.current || dropTimer.current) return
    const wait = Math.max(0, SETTLE_MS - (performance.now() - mountedAt.current))
    dropTimer.current = window.setTimeout(() => {
      dropTimer.current = 0
      drop()
    }, wait)
  }

  // Sweeps the cards into a small pile in the top right corner, out of the
  // way of someone drawing on a phone, with the first piece on top
  const pileUp = () => {
    const engine = engineRef.current
    const size = sizeRef.current
    if (!engine || !size) return
    if (!stash.current) {
      stash.current = { arrangement: arrangement.current, poses: engine.targets(), size, stack: engine.stack() }
    }
    const { poses, order } = pilePoses(items, size, stash.current.stack)
    engine.raise(order[order.length - 1])
    engine.setPiled(true)
    pending.current = null
    setPiled(true)
    if (!dropStarted.current) drop()
    else engine.travel(poses, order, "glide", 35)
  }

  // Puts the piled-up cards back where they were (or, if the desk has changed
  // shape since, where its arrangement puts them)
  const unpile = () => {
    const engine = engineRef.current
    const size = sizeRef.current
    const from = stash.current
    stash.current = null
    setPiled(false)
    engine?.setPiled(false)
    if (!engine || !size || !from) return
    arrangement.current = from.arrangement
    const { poses, stack } = rearrange(from, size)
    engine.setStack(stack)
    if (!dropStarted.current) engine.place(poses, { show: false })
    else engine.travel(poses, [...stack].reverse(), "glide", 35)
  }

  // ---- the engine ------------------------------------------------------------

  useIsomorphicLayoutEffect(() => {
    const table = tableRef.current
    if (!table) return
    mountedAt.current = performance.now()
    const reducedNow = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const engine = new DeskEngine(
      items.map((_, i) => ({ card: cardRefs.current[i]!, shadow: shadowRefs.current[i], tag: tagRefs.current[i] })),
      {
        onRest: (i) => {
          if (pending.current !== i) return
          pending.current = null
          window.clearTimeout(restTimer.current)
          restTimer.current = window.setTimeout(() => setActive(i), REST_MS)
        },
        onDropped: () => {
          window.clearTimeout(landTimer.current)
          landTimer.current = window.setTimeout(() => setLanded(true), REST_MS)
        },
      },
    )
    engine.setReduced(reducedNow)
    engineRef.current = engine
    // Without motion there's no drop-in: the cards are simply there
    if (reducedNow) dropStarted.current = true

    // Sizes come from CSS (they follow the window), read here and on resize
    // rather than while anything moves
    const measure = (): DeskSize | null => {
      const cards = items.map((item, i) => {
        const el = cardRefs.current[i]
        return { w: el?.offsetWidth ?? 0, h: el?.offsetHeight ?? 0, tag: isIcon(item) ? TAG : 0 }
      })
      if (cards.some((c) => !c.w)) return null
      // The strip along the top for the tools (and, on a phone, the hint
      // under them) is kept clear
      const strip = stripRef.current?.offsetHeight ?? 52
      return { W: table.clientWidth, H: table.clientHeight, top: strip + 6, cards }
    }

    // Lays the desk out for its current size
    const layout = () => {
      const size = measure()
      if (!size) return
      const prev = sizeRef.current
      if (prev && sameSize(prev, size)) return
      sizeRef.current = size
      const from = prev && { poses: engine.targets(), size: prev, stack: engine.stack() }
      engine.setSize(size)
      const shown = dropStarted.current
      if (!from) {
        engine.setStack(stackOrder(items, deskClass(size)))
        engine.place(composedPoses(items, size, 0), { show: shown })
        return
      }

      // Drawing on a phone, the cards stay piled up in the corner. Turned on
      // its side, the phone has room for them again; turned back, they're
      // piled up again.
      const narrow = deskClass(size) === "narrow"
      if (drawRef.current && narrow) {
        if (!stash.current) pileUp()
        else if (engine.moving()) engine.retarget(pilePoses(items, size, stash.current.stack).poses)
        else engine.place(pilePoses(items, size, stash.current.stack).poses, { show: shown })
        return
      }
      if (stash.current) {
        unpile()
        return
      }

      const reshaped = deskClass(prev) !== deskClass(size)
      const { poses, stack } = rearrange(from, size)
      if (reshaped) engine.setStack(stack)
      if (!shown) engine.place(poses, { show: false })
      // A new shape: the cards glide into its arrangement
      else if (reshaped) engine.travel(poses, stack, "glide", 35)
      // Cards on their way somewhere go to the same place on the new desk
      else if (engine.moving()) engine.retarget(poses)
      else engine.place(poses)
    }

    layout()
    if (reducedNow) setLanded(true)

    const ro = new ResizeObserver(() => layout())
    ro.observe(table)
    if (stripRef.current) ro.observe(stripRef.current)

    // While a finger holds a card, the page mustn't scroll under it, nor
    // while it's drawing (then a drag from the cards piled in the corner
    // draws). React's touch listeners can't stop that (they're passive), so
    // this one is added by hand, and only to the cards: a swipe over the bare
    // table never waits for it.
    const holdStill = (e: TouchEvent) => {
      if (!e.cancelable) return
      if (drawRef.current) {
        e.preventDefault()
        return
      }
      for (const g of gestures.current.values()) {
        if (g.kind === "card" && g.state === "held") {
          e.preventDefault()
          return
        }
      }
    }
    const cardEls = cardRefs.current.slice()
    cardEls.forEach((el) => el?.addEventListener("touchmove", holdStill, { passive: false }))

    return () => {
      ro.disconnect()
      cardEls.forEach((el) => el?.removeEventListener("touchmove", holdStill))
      engine.destroy()
      engineRef.current = null
    }
    // The helpers above only read refs, so the first render's are as good as
    // any
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items])

  useEffect(() => engineRef.current?.setReduced(reduced), [reduced])

  // Plays only while the table is on screen, and drops the cards in the first
  // time it's well into view: when its top is above the middle of the screen
  // (so on a phone the drop happens in sight, not below the fold), or when
  // half of it is on screen (a desk that fills most of a big screen)
  useEffect(() => {
    const table = tableRef.current
    if (!table) return
    const io = new IntersectionObserver(
      ([e]) => {
        setInView(e.isIntersecting && e.intersectionRatio >= 0.28)
        if (e.intersectionRatio >= 0.48) wantDrop()
      },
      { threshold: [0, 0.3, 0.5] },
    )
    const dropIo = new IntersectionObserver(([e]) => e.isIntersecting && wantDrop(), {
      rootMargin: "0px 0px -45% 0px",
    })
    io.observe(table)
    dropIo.observe(table)

    // A desk at the bottom of the page's first screen, as on most laptops,
    // has its cards dropped in once the page has settled (the section rises
    // into place as it fades in), rather than sitting there empty, its tools
    // over bare dots. Not when all that shows there is the strip along its
    // top with the tools, as on a tall phone: that reads as the top of the
    // section, and the cards drop in as it comes up the screen, where they're
    // seen landing.
    const firstScreen = window.setTimeout(
      () => {
        const r = table.getBoundingClientRect()
        const strip = stripRef.current?.offsetHeight ?? 52
        // How much of the table under the tools is on the first screen, and
        // on screen now (none, if it's been scrolled out of sight since)
        const first = window.innerHeight - (r.top + window.scrollY) - strip
        const now = Math.min(window.innerHeight, r.bottom) - Math.max(0, r.top) - strip
        if (first >= ON_SCREEN && now >= ON_SCREEN) drop()
      },
      Math.max(0, SETTLE_MS - (performance.now() - mountedAt.current)),
    )

    return () => {
      io.disconnect()
      dropIo.disconnect()
      window.clearTimeout(firstScreen)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(
    () => () => {
      window.clearTimeout(hoverTimer.current)
      window.clearTimeout(restTimer.current)
      window.clearTimeout(landTimer.current)
      window.clearTimeout(dropTimer.current)
    },
    [],
  )

  // When the page last scrolled, so a finger that lands while it's still
  // gliding can be told from one reaching for a card
  useEffect(() => {
    const onScroll = () => {
      lastScroll.current = performance.now()
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  // ---- drawing ---------------------------------------------------------------

  const setDrawing = (on: boolean) => {
    if (toolbarRef.current?.contains(document.activeElement)) refocus.current = on ? "done" : "draw"
    drawRef.current = on
    const size = sizeRef.current
    // The cards set off at once (the engine moves them); the tools and the
    // hint are drawn again as a transition, which React fits in between
    // frames, so swapping them doesn't hold up the cards' first frames
    startTransition(() => {
      setDrawMode(on)
      // On a phone the cards are put out of the way, and come back after
      if (on && size && deskClass(size) === "narrow") pileUp()
      if (!on && stash.current) unpile()
    })
  }

  // (Before the page is painted, so focus never drops out of the toolbar for
  // a frame)
  useIsomorphicLayoutEffect(() => {
    const to = refocus.current
    refocus.current = null
    if (to === "done") doneButton.current?.focus({ preventScroll: true })
    else if (to === "draw") drawButton.current?.focus({ preventScroll: true })
  }, [drawMode])

  // Escape puts the pen down, wherever focus is, unless a piece is open (then
  // Escape closes that)
  useEffect(() => {
    if (!drawMode || viewer !== null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawing(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drawMode, viewer])

  // ---- the tools -------------------------------------------------------------

  const tidy = () => {
    const engine = engineRef.current
    const size = sizeRef.current
    if (!engine || !size) return
    arrangement.current = { kind: "tidy" }
    if (!dropStarted.current) return drop()
    const { poses, order } = tidyPoses(items, size)
    engine.travel(poses, order, "glide", 45)
  }

  const scatter = () => {
    const engine = engineRef.current
    const size = sizeRef.current
    if (!engine || !size) return
    const variant = ++scatters.current
    arrangement.current = { kind: "composed", variant }
    // Back into the composed stacking order, then thrown from the bottom of
    // the pile up, so they land in that order
    engine.setStack(stackOrder(items, deskClass(size)))
    if (!dropStarted.current) return drop()
    engine.travel(composedPoses(items, size, variant), engine.stack(), "toss", 55)
  }

  // ---- opening a piece -------------------------------------------------------

  // (A double click opens the piece with its first click. The viewer itself
  // makes sure the second, landing on the dimmed page behind it, doesn't
  // close it again.)
  const open = (i: number) => {
    // Opened before the cards have dropped in (by a screen reader, or voice
    // control): they drop in behind the sheet, so it doesn't close onto an
    // empty desk
    if (!dropStarted.current) drop()
    openedFromDesk.current = true
    // React builds the sheet in short slices rather than all inside the tap,
    // so the frame the tap lands in isn't held up (as the Fan does)
    startTransition(() => setViewer(i))
  }

  // Closed: focus goes to the card for the piece it was closed on (the viewer
  // has just given it back to the card it was opened from)
  useEffect(() => {
    if (viewer !== null) return
    const i = refocusCard.current
    refocusCard.current = null
    if (i !== null) buttonRefs.current[i]?.focus({ preventScroll: true })
  }, [viewer])

  // ---- pointers --------------------------------------------------------------

  const pickUp = (g: CardGesture, x: number, y: number, t: number) => {
    window.clearTimeout(g.timer)
    window.clearTimeout(restTimer.current)
    g.state = "held"
    engineRef.current?.grab(g.i, x, y, t)
    pending.current = g.i
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return
    // A new press is never the end of the last drag
    suppressUntil.current = 0
    const target = e.target as Element
    if (target.closest("[data-desk-ui]")) return
    const engine = engineRef.current
    const table = tableRef.current
    if (!engine || !table) return

    // The cards haven't dropped in yet, so the table looks empty (and they're
    // out of reach). A press there drops them in, rather than starting a line.
    // A finger has to show it's a tap first: one that moves on is scrolling
    // the page, and the cards then drop in once the desk is well into view,
    // where they can be seen landing.
    if (!dropStarted.current) {
      if (e.pointerType === "touch") gestures.current.set(e.pointerId, { kind: "wake" })
      else drop()
      return
    }

    // (A finger that lands within about 10px of a card is the card's, not the
    // table's: Chrome hands a touch that close to a button to the button.)
    const cardEl = target.closest<HTMLElement>("[data-desk-card]")

    if (cardEl && stash.current) {
      gestures.current.set(e.pointerId, { kind: "pile", start: e.nativeEvent, sx: e.clientX, sy: e.clientY })
      table.setPointerCapture(e.pointerId)
      return
    }

    if (cardEl) {
      const i = Number(cardEl.dataset.deskCard)
      // A second finger on a card that's already held leaves it to the first
      for (const g of gestures.current.values()) if (g.kind === "card" && g.i === i) return
      const r = table.getBoundingClientRect()
      const ox = r.left + window.scrollX + table.clientLeft
      const oy = r.top + window.scrollY + table.clientTop
      const x = e.pageX - ox
      const y = e.pageY - oy
      const g: CardGesture = {
        kind: "card",
        i,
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
        timer: 0,
      }
      gestures.current.set(e.pointerId, g)
      window.clearTimeout(hoverTimer.current)
      if (e.pointerType !== "touch" || drawRef.current) {
        // A mouse or a pen picks the card straight up, and so does a finger
        // while drawing, when the page doesn't scroll
        pickUp(g, x, y, e.timeStamp)
      } else if (performance.now() - lastScroll.current > FLING_MS) {
        // A finger resting on the card for a moment picks it up (unless it
        // landed to stop the page gliding on: then only a sideways move does)
        g.timer = window.setTimeout(() => {
          if (g.state === "waiting" && gestures.current.get(e.pointerId) === g) pickUp(g, g.x, g.y, performance.now())
        }, HOLD_MS)
      }
      return
    }

    // The bare table is for drawing: with a mouse or a pen, or with a finger
    // in Draw (otherwise a finger there scrolls the page)
    if (!drawRef.current && e.pointerType === "touch") return
    e.preventDefault()
    table.setPointerCapture(e.pointerId)
    const g: DrawGesture = { kind: "draw", start: e.nativeEvent, sx: e.clientX, sy: e.clientY, drawing: false }
    gestures.current.set(e.pointerId, g)
    // In Draw a tap leaves a dot; otherwise the line waits for a move
    if (drawRef.current) {
      g.drawing = true
      doodles.begin(g.start)
    }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gestures.current.get(e.pointerId)
    if (!g || g.kind === "wake") return
    const dx = e.clientX - g.sx
    const dy = e.clientY - g.sy

    if (g.kind === "pile") {
      // Dragged rather than tapped: drawing, from where it went down
      if (Math.hypot(dx, dy) <= (SLOP[e.pointerType] ?? 6)) return
      const d: DrawGesture = { kind: "draw", start: g.start, sx: g.sx, sy: g.sy, drawing: true }
      gestures.current.set(e.pointerId, d)
      doodles.begin(d.start)
      doodles.extend(e.nativeEvent)
      return
    }

    if (g.kind === "draw") {
      if (!g.drawing) {
        if (Math.hypot(dx, dy) <= DRAW_SLOP) return
        g.drawing = true
        doodles.begin(g.start)
      }
      doodles.extend(e.nativeEvent)
      return
    }

    g.x = e.pageX - g.ox
    g.y = e.pageY - g.oy
    const far = Math.hypot(dx, dy) > (SLOP[g.type] ?? 6)
    if (g.state === "waiting") {
      if (!far) return
      g.moved = true
      if (Math.abs(dx) > Math.abs(dy)) {
        // Sideways first: it's the card. (The page only scrolls up and down
        // here, so it lets a sideways move go.)
        pickUp(g, g.x0, g.y0, g.t0)
        tableRef.current?.setPointerCapture(e.pointerId)
        engineRef.current?.drag(g.i, g.x, g.y, e.timeStamp)
      } else {
        // Up or down first: it's the page, which scrolls
        window.clearTimeout(g.timer)
        g.state = "page"
      }
      return
    }
    if (g.state !== "held") return
    if (!g.moved && far) {
      g.moved = true
      // From here on the card goes wherever the pointer does, even off the table
      tableRef.current?.setPointerCapture(e.pointerId)
    }
    engineRef.current?.drag(g.i, g.x, g.y, e.timeStamp)
  }

  const endGesture = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const g = gestures.current.get(e.pointerId)
    if (!g) return
    gestures.current.delete(e.pointerId)
    if (g.kind === "wake") {
      // (Cancelled, the page took the finger over to scroll)
      if (!cancelled) drop()
      return
    }
    if (g.kind === "draw") {
      if (g.drawing) doodles.end()
      return
    }
    if (g.kind === "pile") {
      // A tap on the pile puts the cards back (and doesn't open the one on top)
      if (cancelled) return
      suppressUntil.current = performance.now() + 600
      setDrawing(false)
      return
    }
    window.clearTimeout(g.timer)
    if (g.state === "held") {
      engineRef.current?.release(g.i, e.timeStamp, cancelled)
      if (g.type === "mouse") letGo.current = { x: e.clientX, y: e.clientY }
      if (g.moved) arrangement.current = { kind: "free" }
      else if (g.type === "touch" && e.timeStamp - g.t0 > LONG_PRESS_MS) suppressUntil.current = performance.now() + 600
    }
    if (g.moved) suppressUntil.current = performance.now() + 600
  }

  // A click that ends a drag (on a card or its tag) doesn't open anything, nor
  // does one on a card that hasn't dropped in yet (they're out of reach until
  // then, so that's only to be sure). A click from the keyboard (detail 0)
  // always does, and the tools are never held up.
  const onClickCapture = (e: React.MouseEvent) => {
    if (e.detail === 0 || !(e.target as Element).closest("[data-desk-card]")) return
    if (performance.now() < suppressUntil.current || !dropStarted.current) {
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

  const onCardKeyDown = (i: number, e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 64 : 16
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }
    const move = moves[e.key]
    if (!move || stash.current) return
    e.preventDefault()
    arrangement.current = { kind: "free" }
    engineRef.current?.nudge(i, move[0], move[1])
  }

  const playing = (i: number) => !reduced && inView && landed && viewer === null && !piled && i === active

  // What the cards call. Made once, so that a card only draws itself again
  // when its own props change; where they need this render's functions, they
  // reach them through a ref kept up to date after each render.
  const latest = useRef({ drop, open, onCardKeyDown })
  useIsomorphicLayoutEffect(() => {
    latest.current = { drop, open, onCardKeyDown }
  })
  const cardEvents = useMemo<CardEvents>(
    () => ({
      setCard: (i, el) => {
        cardRefs.current[i] = el
      },
      setShadow: (i, el) => {
        shadowRefs.current[i] = el
      },
      setButton: (i, el) => {
        buttonRefs.current[i] = el
      },
      setTag: (i, el) => {
        tagRefs.current[i] = el
      },
      hover: (i, e) => {
        // With a mouse, the card under it plays. Not while a thrown card is
        // still sliding, though (that card plays when it stops), nor when a
        // card has only come under a mouse that hasn't moved since it let go
        // of one: the browser says it's been entered, but nobody pointed at it.
        if (e.pointerType !== "mouse" || e.buttons || gestures.current.size || stash.current) return
        const thrown = pending.current
        if (thrown !== null && engineRef.current && !engineRef.current.resting(thrown)) return
        const at = letGo.current
        if (at && Math.abs(e.clientX - at.x) < 2 && Math.abs(e.clientY - at.y) < 2) return
        window.clearTimeout(hoverTimer.current)
        hoverTimer.current = window.setTimeout(() => setActive(i), HOVER_MS)
      },
      unhover: () => window.clearTimeout(hoverTimer.current),
      focus: (i, e) => {
        // Tabbing to a card picks it up a little and brings it to the top for
        // as long as it has focus, so it's never hidden under another, then
        // puts it back where it was in the pile
        if (!(e.target as Element).matches(":focus-visible")) return
        if (!dropStarted.current) latest.current.drop()
        engineRef.current?.raise(i, true)
        engineRef.current?.setLift(i, 0.35)
        if (!stash.current) setActive(i)
      },
      blur: (i, e) => {
        // (Focus moving from the card to its tag keeps it up)
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
        engineRef.current?.setLift(i, 0)
        engineRef.current?.lower(i)
      },
      open: (i) => latest.current.open(i),
      key: (i, e) => latest.current.onCardKeyDown(i, e),
    }),
    [],
  )

  return (
    <>
      <div
        ref={tableRef}
        data-no-spark
        role="group"
        aria-label="Work"
        aria-describedby={helpId}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => endGesture(e, false)}
        onPointerCancel={(e) => endGesture(e, true)}
        onClickCapture={onClickCapture}
        onContextMenu={onContextMenu}
        className={cn(
          // Full width, breaking out of the page's column: a band of desk
          // across the page with room to throw things
          "relative isolate mx-[calc(50%_-_50vw)] select-none overflow-hidden border-y border-border",
          // The cards' size and the desk's height. On a phone a card is a
          // little under half the screen wide, an icon pack a little over a
          // quarter, and the desk half as tall again as it's wide.
          "[--card-w:clamp(140px,45vw,230px)] sm:[--card-w:clamp(190px,30vw,220px)] lg:[--card-w:250px] xl:[--card-w:270px]",
          "[--icon-k:0.56] sm:[--icon-k:0.76]",
          "h-[clamp(460px,146vw,680px)] sm:h-[640px] lg:h-[660px] xl:h-[680px]",
          // A phone on its side (or any short, wide window): the desk is three
          // quarters of the screen's height, so there's always page above or
          // below it to scroll by, with cards to match
          "[@media(max-height:540px)_and_(orientation:landscape)]:h-[75svh]",
          "[@media(max-height:540px)_and_(orientation:landscape)]:[--card-w:31svh]",
          "[@media(max-height:540px)_and_(orientation:landscape)]:[--icon-k:0.76]",
          // A finger on the bare table scrolls the page, except when drawing
          // (then the drawing takes it: see below)
          "touch-pan-y touch-pinch-zoom",
          dotGrid,
        )}
        style={{ cursor: PENCIL_CURSOR }}
      >
        <p id={helpId} className="sr-only">
          Each card is a piece of work. Press Enter to open one. With a card focused, the arrow keys slide it across
          the table.
        </p>

        {/* What you draw goes on the table, under the cards. While drawing,
            it's what a finger on the bare table lands on, and it doesn't let
            the page scroll. (Saying so on the table itself would have every
            card's style worked out again, which cost a long frame.) */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={cn("absolute inset-0 h-full w-full", drawMode ? "touch-none" : "pointer-events-none")}
        />

        {/* Tools top left, and how it works: beside them, or on a narrow
            screen under them, where the drawing tools and the hint wouldn't
            both fit on one line. First, so the tools come before the cards
            when tabbing, as they do on screen. */}
        <div ref={stripRef} className="pointer-events-none absolute inset-x-0 top-0 z-[1000]">
          <div className="mx-auto flex max-w-2xl flex-col items-start gap-[5px] px-6 pb-1 pt-[7px] sm:h-[52px] sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:py-0">
            <div
              ref={toolbarRef}
              data-desk-ui
              role="toolbar"
              aria-label="Desk"
              onKeyDown={(e) => {
                // The arrow keys move along the tools, as in any toolbar
                if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return
                const tools = Array.from(e.currentTarget.querySelectorAll("button"))
                const at = tools.indexOf(document.activeElement as HTMLButtonElement)
                if (at === -1) return
                e.preventDefault()
                tools[(at + (e.key === "ArrowRight" ? 1 : tools.length - 1)) % tools.length].focus()
              }}
              className="pointer-events-auto flex items-center gap-1 rounded-full border border-border bg-background/90 p-1 shadow-sm"
            >
              {drawMode ? (
                <>
                  <Tool
                    icon={Check}
                    label="Done"
                    pressed
                    onClick={() => setDrawing(false)}
                    ariaLabel="Done drawing"
                    buttonRef={doneButton}
                  />
                  {INKS.map((ink) => (
                    <button
                      key={ink.id}
                      type="button"
                      onClick={() => doodles.setInk(ink.id)}
                      aria-label={`${ink.label} pen`}
                      aria-pressed={doodles.ink === ink.id}
                      className={cn("flex h-7 w-7 items-center justify-center rounded-full transition-colors", TOOL_HOVER)}
                    >
                      <span
                        className={cn(
                          "block h-3.5 w-3.5 rounded-full transition-transform",
                          ink.color === null && "bg-foreground",
                          doodles.ink === ink.id
                            ? "scale-110 ring-2 ring-foreground/20 ring-offset-1 ring-offset-background"
                            : "scale-90",
                        )}
                        style={ink.color ? { backgroundColor: ink.color } : undefined}
                      />
                    </button>
                  ))}
                </>
              ) : (
                <>
                  <Tool icon={LayoutGrid} label="Tidy" onClick={tidy} ariaLabel="Tidy the cards into a grid" />
                  <Tool icon={Shuffle} label="Scatter" onClick={scatter} ariaLabel="Scatter the cards" />
                  <Tool
                    icon={Pencil}
                    label="Draw"
                    onClick={() => setDrawing(true)}
                    ariaLabel="Draw on the table"
                    buttonRef={drawButton}
                  />
                </>
              )}
              {/* Takes back the last line. On a phone it's there only while
                  drawing, so the tools fit on one line. */}
              {doodles.canUndo && (
                <button
                  type="button"
                  onClick={doodles.undo}
                  aria-label="Undo"
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors",
                    TOOL_HOVER,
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
                    "flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors",
                    TOOL_HOVER,
                    !drawMode && "hidden sm:flex",
                  )}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {/* What a finger does differs from what a mouse does, so the hint
                follows the pointer rather than the screen's width */}
            <p className="whitespace-nowrap text-xs leading-4 text-muted-foreground">
              {piled ? (
                <>
                  <span className="[@media(pointer:fine)]:hidden">Draw anywhere · Tap the pile to put it back</span>
                  <span className="hidden [@media(pointer:fine)]:inline">Draw anywhere · Click the pile to put it back</span>
                </>
              ) : drawMode ? (
                "Draw on the table · The cards still move"
              ) : (
                <>
                  <span className="[@media(pointer:fine)]:hidden">Hold a card to move it · Tap to open it</span>
                  <span className="hidden [@media(pointer:fine)]:inline">
                    Throw the cards around · Click one to open it
                  </span>
                </>
              )}
            </p>
          </div>
        </div>

        {items.map((item, i) => (
          <DeskCard key={item.slug} item={item} i={i} z={firstZ[i]} playing={playing(i)} on={cardEvents} />
        ))}
      </div>

      {viewer !== null && (
        <WorkViewer
          items={items}
          startIndex={viewer}
          onClose={(last) => {
            refocusCard.current = openedFromDesk.current ? last : null
            openedFromDesk.current = false
            setViewer(null)
            setActive(last)
            // If you flicked on to another piece, that card hops to the top
            // of the pile, so you can see where it is
            if (last !== viewer) engineRef.current?.hop(last)
          }}
        />
      )}
    </>
  )
}

function Tool({
  icon: Icon,
  label,
  ariaLabel,
  pressed,
  onClick,
  buttonRef,
}: {
  icon: LucideIcon
  label: string
  ariaLabel: string
  pressed?: boolean
  onClick: () => void
  buttonRef?: React.Ref<HTMLButtonElement>
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={pressed}
      className={cn(
        "flex h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors",
        pressed ? "bg-foreground text-background" : cn("text-muted-foreground", TOOL_HOVER),
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {label}
    </button>
  )
}
