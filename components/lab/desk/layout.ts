// Where the work lies on the desk: the composed mess it starts in, the neat
// grid Tidy puts it in, the messes Scatter throws it back into, and the pile
// it's swept into on a phone while someone draws. These are plain functions
// of the table's measured size, with nothing random in them, so every visit
// and every resize lays the desk out the same way.

import type { CardItem } from "@/components/work/card-face"

export interface Pose {
  // The card's middle, in px from the table's top left corner
  x: number
  y: number
  // Turn in degrees, clockwise
  r: number
  // Size, where 1 is the card's size in CSS
  s: number
}

export interface CardSize {
  // As laid out in CSS
  w: number
  h: number
  // How far its download tag hangs below it (icon packs only)
  tag: number
}

export interface DeskSize {
  // The table
  W: number
  H: number
  // The strip along the top of the table kept clear for the toolbar
  top: number
  // Each card. The icon packs are smaller prints than the apps and case
  // studies, so the work leads and there's room on a phone for everything.
  cards: CardSize[]
}

// The desk's shape decides how the work is laid out on it: a tall, narrow
// desk on a phone; a squarer one on a tablet; a wide band on a big screen (or
// a phone on its side, which is wide and short, however few pixels across)
export type DeskClass = "narrow" | "medium" | "wide"

export function deskClass(size: Pick<DeskSize, "W" | "H">): DeskClass {
  if (size.W < 640 && size.W < size.H * 1.2) return "narrow"
  if (size.W < 1024 && size.W < size.H * 1.9) return "medium"
  return "wide"
}

type Role = "hero" | "icon"

// A place on the desk for one card. u and v run from -1 to 1 across the space
// a card's middle can be in without the card leaving the table: -1 puts its
// edge against the left (or top) of that space and 1 against the right (or
// bottom). r is its turn in degrees.
interface Slot {
  role: Role
  u: number
  v: number
  r: number
}

// Each composition lists its places from the bottom of the pile to the top.
// The work fills them by role: the apps and case studies take the hero
// places, best first from the top of the pile down (Macro, then Ravelin, then
// Scene, then GetGround), and the icon packs take places where their icon,
// their Free sticker and their download tag all stay in sight.

// A phone: a tall, narrow desk with cards a little under half its width, so
// some have to overlap. Macro lies top left, on top of the apps (it's the
// first thing seen, and the first to play), with FotMob tucked over a corner
// of Ravelin, top right. Garmin and Voyager, the other icon packs, lie down
// the left edge, Garmin on top of everything, since an icon pack is small and
// hides little. Scene lies across the bottom in the middle, over GetGround,
// which shows its right side in the bottom right corner. Each piece of work
// keeps at least half of itself in sight (Macro, Ravelin and Scene nearly
// all), and every icon pack its icon, its Free sticker and its tag.
const NARROW: Slot[] = [
  { role: "hero", u: 1, v: 1, r: 2 },
  { role: "hero", u: -0.05, v: 0.86, r: -7 },
  { role: "icon", u: -1, v: 1, r: 4 },
  { role: "hero", u: 1, v: -0.66, r: 2 },
  { role: "icon", u: 0.21, v: -1, r: -8 },
  { role: "hero", u: -0.99, v: -1, r: -2 },
  { role: "icon", u: -1, v: 0.18, r: -2 },
]

// A tablet, or a narrow window: three up and four down, overlapping at the
// corners
const MEDIUM: Slot[] = [
  { role: "hero", u: 0.82, v: -0.9, r: 5 },
  { role: "hero", u: -0.82, v: -1, r: -4 },
  { role: "hero", u: -0.36, v: 1, r: 3 },
  { role: "icon", u: 1, v: 0.9, r: 6 },
  { role: "icon", u: -1, v: 0.85, r: -6 },
  { role: "icon", u: 0.4, v: 1, r: -4 },
  { role: "hero", u: 0.0, v: -0.82, r: -2 },
]

// A wide window: a zigzag across the middle, the apps and case studies
// along the top, the icon packs along the bottom with their tags hanging
// clear, everything overlapping only at the corners
const WIDE: Slot[] = [
  { role: "hero", u: 0.68, v: -0.62, r: 5 },
  { role: "hero", u: -0.66, v: -0.95, r: -6 },
  { role: "hero", u: -0.31, v: 0.92, r: 3 },
  { role: "icon", u: 1, v: 0.55, r: 7 },
  { role: "icon", u: -1, v: 0.78, r: -8 },
  { role: "icon", u: 0.37, v: 1, r: -4 },
  { role: "hero", u: 0.02, v: -1, r: -2 },
]

// Kept as one table so the layouts can be checked from outside
export const COMPOSITIONS: Record<DeskClass, Slot[]> = { narrow: NARROW, medium: MEDIUM, wide: WIDE }

// How far Scatter moves a card from its place, at most (in u, v and degrees).
// Less on a phone, where there's less room to be untidy in.
const JITTER: Record<DeskClass, { u: number; v: number; r: number }> = {
  narrow: { u: 0.08, v: 0.06, r: 3 },
  medium: { u: 0.16, v: 0.2, r: 5 },
  wide: { u: 0.16, v: 0.2, r: 5 },
}

// On a very wide window the cards stay a group in the middle rather than a
// row across the whole screen; the table either side is for throwing them
// onto
const MAX_SPREAD = 1240
const SIDE = 10 // px kept clear of the table's sides
const FOOT = 12 // and of its bottom

export const isIcon = (item: CardItem) => item.kind === "icons"

// Half the width and height of a card's bounding box once it's turned. The tag
// under an icon pack makes it reach further down.
export function extents(w: number, h: number, r: number, tag: number) {
  const a = (r * Math.PI) / 180
  const c = Math.abs(Math.cos(a))
  const s = Math.abs(Math.sin(a))
  const hx = (w / 2) * c + (h / 2) * s
  const hy = (w / 2) * s + (h / 2) * c
  return { hx, up: hy, down: hy + tag }
}

// Where a card's middle can go: anywhere that keeps the card on the table and
// out from under the toolbar. Shared with the engine, so a card that's thrown
// stops where a card that's placed would.
export function deskBounds(size: Pick<DeskSize, "W" | "H" | "top">) {
  const { W, H, top } = size
  return { minX: 4, maxX: W - 4, minY: top - 6, maxY: H - 4 }
}

// Moves each pose just far enough to put its card wholly on the table, as the
// card would be at that size and turn
export function keepOnDesk(poses: Pose[], size: DeskSize): Pose[] {
  const { minX, maxX, minY, maxY } = deskBounds(size)
  return poses.map((p, i) => {
    const c = size.cards[i]
    if (!c) return p
    const e = extents(c.w * p.s, c.h * p.s, p.r, c.tag)
    return {
      ...p,
      x: clamp(p.x, minX + e.hx, Math.max(minX + e.hx, maxX - e.hx)),
      y: clamp(p.y, minY + e.up, Math.max(minY + e.up, maxY - e.down)),
    }
  })
}

// Which place each card goes in, as an index into the composition's slots
function assign(items: CardItem[], slots: Slot[]) {
  const all = items.map((_, i) => i)
  const heroes = all.filter((i) => !isIcon(items[i]))
  const icons = all.filter((i) => isIcon(items[i]))
  // Places from the top of the pile down, so the first piece gets the top
  const heroSlots = slots.map((_, k) => k).filter((k) => slots[k].role === "hero").reverse()
  const iconSlots = slots.map((_, k) => k).filter((k) => slots[k].role === "icon").reverse()
  const slotOf = new Array<number>(items.length).fill(-1)
  heroes.forEach((i, k) => k < heroSlots.length && (slotOf[i] = heroSlots[k]))
  icons.forEach((i, k) => k < iconSlots.length && (slotOf[i] = iconSlots[k]))
  // Anything left over (more work than places) takes whatever's free
  const free = slots.map((_, k) => k).filter((k) => !slotOf.includes(k))
  slotOf.forEach((k, i) => {
    if (k === -1 && free.length) slotOf[i] = free.shift()!
  })
  return slotOf
}

// The order the cards are stacked in for a desk this shape, bottom first.
// Pieces without a place go underneath.
export function stackOrder(items: CardItem[], cls: DeskClass = "wide") {
  const slotOf = assign(items, COMPOSITIONS[cls])
  return items.map((_, i) => i).sort((a, b) => slotOf[a] - slotOf[b])
}

// A small, repeatable wobble for a card in a given scatter: -1 to 1
function wobble(i: number, variant: number, salt: number) {
  const s = Math.sin(i * 12.9898 + variant * 78.233 + salt * 37.719) * 43758.5453
  return (s - Math.floor(s)) * 2 - 1
}

// The desk as composed: every card at its place. Variant 0 is the arrangement
// it starts in; Scatter uses the others, which move each card a little from
// its place so a new mess never looks quite like the last.
export function composedPoses(items: CardItem[], size: DeskSize, variant = 0): Pose[] {
  const { W, H, top, cards } = size
  const cls = deskClass(size)
  const slots = COMPOSITIONS[cls]
  const slotOf = assign(items, slots)
  const jitter = JITTER[cls]
  const spread = Math.min(W - SIDE * 2, MAX_SPREAD)
  const left = (W - spread) / 2
  const bottom = H - FOOT

  return items.map((_, i) => {
    const slot: Slot = slots[slotOf[i]] ?? { role: "hero", u: wobble(i, 0, 1), v: wobble(i, 0, 2), r: wobble(i, 0, 3) * 8 }
    const j = variant === 0 ? 0 : 1
    const u = clamp(slot.u + j * wobble(i, variant, 1) * jitter.u, -1, 1)
    const v = clamp(slot.v + j * wobble(i, variant, 2) * jitter.v, -1, 1)
    const r = slot.r + j * wobble(i, variant, 3) * jitter.r
    const c = cards[i]
    const e = extents(c.w, c.h, r, c.tag)
    const x = lerp(left + e.hx, left + spread - e.hx, (u + 1) / 2)
    const y = lerp(top + e.up, Math.max(top + e.up, bottom - e.down), (v + 1) / 2)
    return { x, y, r, s: 1 }
  })
}

// The order the cards drop onto the desk the first time it comes into view:
// from the top of the desk down, so the first ones land where the eye is, but
// never a card before one it lies on, so nothing falls in under a card that's
// already there
export function dropOrder(poses: Pose[], stack: number[], size: DeskSize): number[] {
  const n = poses.length
  const z = new Array<number>(n)
  stack.forEach((i, k) => (z[i] = k))
  const box = poses.map((p, i) => {
    const c = size.cards[i] ?? { w: 0, h: 0, tag: 0 }
    const e = extents(c.w * p.s, c.h * p.s, p.r, c.tag)
    return { l: p.x - e.hx, r: p.x + e.hx, t: p.y - e.up, b: p.y + e.down }
  })
  const overlaps = (a: number, b: number) =>
    box[a].l < box[b].r && box[b].l < box[a].r && box[a].t < box[b].b && box[b].t < box[a].b
  const order: number[] = []
  const done = new Set<number>()
  while (order.length < n) {
    // The highest card on the desk whose every card underneath has landed
    let next = -1
    for (let i = 0; i < n; i++) {
      if (done.has(i)) continue
      let ready = true
      for (let j = 0; j < n && ready; j++) if (!done.has(j) && z[j] < z[i] && overlaps(i, j)) ready = false
      if (ready && (next === -1 || box[i].t < box[next].t)) next = i
    }
    // (Can't happen, as stacking has no loops; but never hang)
    if (next === -1) next = stack.find((i) => !done.has(i))!
    order.push(next)
    done.add(next)
  }
  return order
}

// Tidy: every card upright in a grid. The apps and case studies come first,
// in rows, then the icon packs in a row of their own underneath, so their
// tags hang along the bottom. From one card to the next is a whole number of
// the table's 16px dots, across and down, and each row's top is on a row of
// dots; each row is centred on the table, so the margins either side match.
// Returns the poses and the order to move the cards in (reading order).
export const DOT = 16

interface TidyRow {
  cards: number[]
  w: number
  h: number
  tag: number
}

// A grid's rows at scale s, with the dots rounded to: the step from one card
// to the next across each row, how wide each row is, and the step down to the
// next row
function tidyGrid(rows: TidyRow[], s: number, gap: number) {
  const pitchX = rows.map((row) => Math.ceil((row.w * s + gap) / DOT) * DOT)
  const rowW = rows.map((row, k) => pitchX[k] * (row.cards.length - 1) + row.w * s)
  const pitchY = rows.map((row) => Math.ceil((row.h * s + row.tag + gap) / DOT) * DOT)
  // Down to the last row, and that row's own height
  const last = rows[rows.length - 1]
  const height = pitchY.slice(0, -1).reduce((a, b) => a + b, 0) + (last ? last.h * s + last.tag : 0)
  return { pitchX, rowW, pitchY, width: Math.max(0, ...rowW), height }
}

export function tidyPoses(items: CardItem[], size: DeskSize): { poses: Pose[]; order: number[] } {
  const { W, H, top, cards } = size
  const n = items.length
  const all = items.map((_, i) => i)
  const heroes = all.filter((i) => !isIcon(items[i]))
  const icons = all.filter((i) => isIcon(items[i]))
  const order = [...heroes, ...icons]
  const heroW = Math.max(1, ...heroes.map((i) => cards[i].w))
  const heroH = Math.max(1, ...heroes.map((i) => cards[i].h))
  const iconW = Math.max(1, ...icons.map((i) => cards[i].w))
  const iconH = Math.max(1, ...icons.map((i) => cards[i].h))
  const tag = Math.max(0, ...icons.map((i) => cards[i].tag))
  const narrow = deskClass(size) === "narrow"
  const availW = Math.min(W - (narrow ? 40 : 48), 1100)
  const availH = H - top - FOOT - 8
  const gap = narrow ? 12 : 16

  const rowsFor = (hc: number, ic: number) => {
    const rows: TidyRow[] = []
    for (let k = 0; k < heroes.length; k += hc) rows.push({ cards: heroes.slice(k, k + hc), w: heroW, h: heroH, tag: 0 })
    for (let k = 0; k < icons.length; k += ic) rows.push({ cards: icons.slice(k, k + ic), w: iconW, h: iconH, tag })
    return rows
  }

  // As many heroes to a row, and icon packs to a row, as make the cards
  // biggest. Everything shares one scale, so the icon packs stay the smaller
  // prints they are on the desk. Of two ways that make them as big as each
  // other, the one with fewer rows wins, so a card isn't left on a row of its
  // own when there's room for it beside the others.
  let best = { hc: heroes.length, ic: icons.length, s: 0, rows: Infinity }
  for (let hc = 1; hc <= Math.max(1, heroes.length); hc++) {
    for (let ic = 1; ic <= Math.max(1, icons.length); ic++) {
      const hr = Math.ceil(heroes.length / hc)
      const ir = icons.length ? Math.ceil(icons.length / ic) : 0
      const sW = Math.min(
        (availW - (hc - 1) * gap) / (hc * heroW),
        icons.length ? (availW - (ic - 1) * gap) / (ic * iconW) : Infinity,
      )
      const sH = (availH - (hr + ir - 1) * gap - ir * tag) / (hr * heroH + ir * iconH)
      let s = Math.min(sW, sH, 0.86)
      // Rounding the steps between cards up to whole dots makes the grid a
      // little bigger than the space it was sized for, so it's made a little
      // smaller, until it fits
      const rows = rowsFor(hc, ic)
      while (s > 0.1) {
        const grid = tidyGrid(rows, s, gap)
        if (grid.width <= availW && grid.height <= availH) break
        s -= 0.004
      }
      const bigger = s > best.s + 0.005
      const asBig = s > best.s - 0.005
      if (bigger || (asBig && rows.length < best.rows)) best = { hc, ic, s, rows: rows.length }
    }
  }

  const { hc, ic, s } = best
  const rows = rowsFor(hc, ic)
  const grid = tidyGrid(rows, s, gap)
  const poses = new Array<Pose>(n)
  let y0 = snap(top + Math.max(0, (availH - grid.height) / 2)) + 1
  rows.forEach((row, k) => {
    const cw = row.w * s
    const x0 = (W - grid.rowW[k]) / 2
    row.cards.forEach((i, col) => {
      const c = cards[i]
      poses[i] = { x: x0 + col * grid.pitchX[k] + cw / 2, y: y0 + (c.h * s) / 2, r: 0, s }
    })
    y0 += grid.pitchY[k]
  })
  return { poses, order }
}

// While someone draws on a phone the cards are swept into a small pile in the
// top right corner, out of the way, with the first piece on top. Returns the
// poses and the order to move the cards in (the top of the pile last).
export function pilePoses(items: CardItem[], size: DeskSize, stack: number[]): { poses: Pose[]; order: number[] } {
  const { W, top, cards } = size
  const heroW = Math.max(1, ...cards.map((c) => c.w))
  const heroH = Math.max(1, ...cards.map((c) => c.h))
  // About a quarter of the desk's width across
  const s = clamp((W * 0.24) / heroW, 0.2, 0.5)
  const cx = W - 22 - (heroW * s) / 2
  const cy = top + 8 + (heroH * s) / 2
  // The first piece goes on top; the rest keep the order they were stacked in
  const first = Math.max(0, items.findIndex((item) => !isIcon(item)))
  const order = [...stack.filter((i) => i !== first), first]
  const poses = new Array<Pose>(items.length)
  order.forEach((i, k) => {
    const turn = (k % 2 === 0 ? -1 : 1) * (3 + ((k * 5) % 7))
    poses[i] = { x: cx + wobble(i, 9, 1) * 4, y: cy + wobble(i, 9, 2) * 4, r: k === order.length - 1 ? -3 : turn, s }
  })
  return { poses, order }
}

const snap = (v: number) => Math.round(v / DOT) * DOT
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
