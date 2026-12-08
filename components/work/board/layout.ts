// Where the work lies on the board. Every number here is a share of the board
// (or, for turns, degrees), so a layout scales with the column it's in. There
// are two hand-placed layouts: one for the desktop column and one for phones.
// The board's width decides which is used (see WIDE_FROM).
//
// The cards are first positioned by a transform worked out from these
// numbers in CSS (board.tsx), so the board is laid out before any script
// runs. Once the page is running, the engine (board-engine.ts) takes over and
// places them in pixels: from the same spots, or from where they were left
// earlier in the session (see loadPlaces).

export interface Spot {
  // The card's middle, as a share of the board's width and height
  x: number
  y: number
  // Turn in degrees, clockwise
  r: number
  // Stacking order: higher lies on top
  z: number
}

export interface BoardLayout {
  name: "wide" | "narrow"
  // The board's height, as a share of its width
  ratio: number
  // Each card's width, as a share of the board's
  card: number
  // One spot per piece of work, in the order getBoardItems gives them
  // (Macro, Ravelin, Scene, GetGround)
  spots: Spot[]
}

// The cards are 4:3, landscape
export const CARD_RATIO = 3 / 4

// From this board width (px) up, the wide layout is used. On the homepage
// that's any window wider than a phone held upright: the board is the
// column's width, the window's less its 24px margins, up to 624px.
// Keep in step with the [@container_board_(min-width:440px)] variants in
// board.tsx.
export const WIDE_FROM = 440

// Both layouts lay the cards loosely in two rows of two, every card keeping
// its own small turn, with the phones and the dashboards on the diagonals,
// so Ravelin's and GetGround's white panels never stack up into one block.
// As laid out, no card overlaps another, and the bottom right corner is left
// bare for the drawing tools.

// The desktop column: a 624 x 440 board with 234 x 176 cards (all of it
// scaled down on a narrower window). The cards are spread out to the board's
// edges rather than gathered in the middle: Macro and Ravelin towards the top
// corners, Ravelin a little higher; GetGround below Macro and in from the
// left; Scene halfway down on the right, under Ravelin. That leaves bare
// board at the top in the middle, in the bottom left corner and in the
// bottom right one, where the tools are.
const WIDE: BoardLayout = {
  name: "wide",
  ratio: 440 / 624,
  card: 0.375,
  spots: [
    // Macro, top left: the first thing seen
    { x: 0.25, y: 0.29, r: -3.5, z: 2 },
    // Ravelin, top right, higher
    { x: 0.735, y: 0.23, r: 2, z: 3 },
    // Scene, right, its top edge under Ravelin's
    { x: 0.73, y: 0.67, r: -2, z: 1 },
    // GetGround, bottom, in from the left
    { x: 0.32, y: 0.73, r: 2.5, z: 4 },
  ],
}

// A phone: the board about square, as short as it can be with the cards
// still big enough to read, and the cards a little smaller than half its
// width (150px on a 390px phone), so that none of them overlaps another
// and a good part of the board is left bare to draw on. Scene sits higher
// than GetGround to leave the corner below it bare.
const NARROW: BoardLayout = {
  name: "narrow",
  ratio: 1.05,
  card: 0.44,
  spots: [
    { x: 0.26, y: 0.25, r: -3, z: 2 },
    { x: 0.74, y: 0.21, r: 2.5, z: 3 },
    { x: 0.74, y: 0.63, r: -2.5, z: 1 },
    { x: 0.27, y: 0.71, r: 2, z: 4 },
  ],
}

export const LAYOUTS = { narrow: NARROW, wide: WIDE }

export function layoutFor(boardWidth: number): BoardLayout {
  return boardWidth >= WIDE_FROM ? WIDE : NARROW
}

// ---- in pixels ---------------------------------------------------------------

// A card's place on the board in CSS px, as the engine works with it
export interface Pose {
  // The card's middle, from the board's top left corner (inside its border)
  x: number
  y: number
  // Turn in degrees, clockwise
  r: number
}

export interface BoardSize {
  // The board inside its border
  W: number
  H: number
  // A card, as laid out in CSS
  cw: number
  ch: number
}

// How far in from the board's edges a card comes to rest (px), so its soft
// shadow stays on the board
export const EDGE = 8

// How far a card reaches from its middle, across and down, turned r degrees
// and grown by s
export function reach(cw: number, ch: number, r: number, s = 1) {
  const a = (r * Math.PI) / 180
  const c = Math.abs(Math.cos(a))
  const n = Math.abs(Math.sin(a))
  return { hx: (s * (cw * c + ch * n)) / 2, hy: (s * (cw * n + ch * c)) / 2 }
}

// Moves a pose, if it has to, so its card lies wholly on the board
export function keepOn(p: Pose, size: BoardSize): Pose {
  const { hx, hy } = reach(size.cw, size.ch, p.r)
  const clamp = (v: number, lo: number, hi: number) => (hi < lo ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v)))
  return {
    x: clamp(p.x, EDGE + hx, size.W - EDGE - hx),
    y: clamp(p.y, EDGE + hy, size.H - EDGE - hy),
    r: p.r,
  }
}

// The hand-placed spots, in pixels on a board of this size
export function spotPoses(layout: BoardLayout, size: BoardSize): Pose[] {
  return layout.spots.map((s) => keepOn({ x: s.x * size.W, y: s.y * size.H, r: s.r }, size))
}

// The hand-placed stacking order, bottom card first
export function spotStack(layout: BoardLayout): number[] {
  return layout.spots.map((s, i) => [s.z, i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i)
}

// ---- kept for the session --------------------------------------------------

// Where the cards were left, kept for as long as the tab is open (so coming
// back to the page finds them where they were, but a new visit starts from
// the hand-placed layout). Each layout keeps its own: cards moved on a phone
// held upright are still where they were when it's turned back. Places are
// shares of the board, so they fit a board of any size.
const KEY = "work-board"

interface Saved {
  // The work they're for, in order, so a change to the work starts afresh
  slugs: string[]
  places: Pose[]
  stack: number[]
}

export function loadPlaces(layout: BoardLayout, slugs: string[], size: BoardSize) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(`${KEY}:${layout.name}`) ?? "null") as Saved | null
    if (!saved || saved.slugs.join() !== slugs.join() || saved.places.length !== slugs.length) return null
    if ([...saved.stack].sort((a, b) => a - b).join() !== slugs.map((_, i) => i).join()) return null
    const poses = saved.places.map((p) => keepOn({ x: p.x * size.W, y: p.y * size.H, r: p.r }, size))
    if (poses.some((p) => !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.r))) return null
    return { poses, stack: saved.stack }
  } catch {
    return null
  }
}

export function savePlaces(layout: BoardLayout, slugs: string[], poses: Pose[], stack: number[], size: BoardSize) {
  const saved: Saved = {
    slugs,
    places: poses.map((p) => ({
      x: Math.round((p.x / size.W) * 1e4) / 1e4,
      y: Math.round((p.y / size.H) * 1e4) / 1e4,
      r: Math.round(p.r * 100) / 100,
    })),
    stack,
  }
  try {
    sessionStorage.setItem(`${KEY}:${layout.name}`, JSON.stringify(saved))
  } catch {
    // Storage full or off: the cards just won't be where they were next time
  }
}
