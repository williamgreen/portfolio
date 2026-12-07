// Where a card sits as it travels along the ribbon. `d` is how far the card is
// from the middle of the strip, in cards: 0 is dead centre, 1 is the next card
// to the right, -1 the next to the left. In the middle a card stands up
// straight at full size; either side of it, cards narrow as if turning away
// round the curve of the strip, lean out, sink a little, shrink and dim, so
// scrolling feels like riffling through a deck rather than sliding a list.
//
// The pose is flat (2D) on purpose. A real 3D turn (perspective and rotateY)
// looks much the same, but Chrome draws a layer whose 3D transform is being
// animated at a lower resolution, so on a phone the card in the middle went
// soft, the small print on the icon packs most of all. Narrowing the card by
// the cosine of the turn gives the same foreshortening and stays sharp.
//
// The same table of poses drives both ways the strip can be animated: CSS
// keyframes for a scroll-driven animation, which runs on the compositor (see
// styles.ts), and, in browsers without those, poseAt() called from a scroll
// handler (see strip.ts). The handler interpolates the table exactly as the
// browser interpolates the keyframes, so both look the same.

// Beyond this many cards from the middle a card holds its pose
export const REACH = 2.5
// Keyframes per card of travel: enough that straight lines between them
// trace the curves below without visible corners
const PER_CARD = 4

const TURN = 24 // deg the card seems turned by at the reach (it narrows by its cosine)
const LEAN = 5 // deg, tops leaning out, at the reach
const SINK = 4 // % of the card's height
const SHRINK = 0.16 // lost from the scale at the reach
// How strongly a card is veiled with the table's colour at the reach, which
// dims it. Much less in dark mode: there, a darkened light card reads as a
// grey one, and every card should look the same colour.
const DIM = { light: 0.22, dark: 0.05 }
// The share of the room freed by shrinking that neighbours close up, so the
// gaps between cards look even all the way along rather than opening up
const CLOSE_UP = 0.9

export type Theme = keyof typeof DIM

export interface Pose {
  x: number // % of the card's width
  y: number // % of the card's height
  rz: number // deg
  sx: number // scale across: the shrink and the turn together
  sy: number // scale up and down: the shrink alone
}

// 0 in the middle, rising towards 1 at the reach. Flat to begin with, so a
// card passing the middle holds upright for a moment, then turning quickly.
function curve(t: number) {
  return (t * t) / (t * t + 0.35)
}

// How wide a card looks at distance t, as a share of its real width
function seenWidth(t: number) {
  return (1 - SHRINK * curve(t)) * Math.cos((TURN * curve(t) * Math.PI) / 180)
}

// How far a card at distance t moves in towards the middle, in card widths:
// the room freed by every card between it and the middle, added up
function closeUp(t: number) {
  const steps = 48
  let sum = 0
  for (let k = 0; k < steps; k++) sum += 1 - seenWidth(((k + 0.5) / steps) * t)
  return (sum / steps) * t * CLOSE_UP
}

const STILL: Pose = { x: 0, y: 0, rz: 0, sx: 1, sy: 1 }

function exactPose(d: number): Pose {
  const t = Math.min(Math.abs(d), REACH)
  const side = Math.sign(d)
  const c = curve(t)
  const s = 1 - SHRINK * c
  return {
    x: -side * closeUp(t) * 100,
    y: SINK * c,
    rz: side * LEAN * c,
    sx: s * Math.cos((TURN * c * Math.PI) / 180),
    sy: s,
  }
}

// Distances from the middle at each keyframe, from the far right (progress 0,
// where a card comes in) to the far left (progress 1, where it goes out)
const LAST = Math.round(REACH * 2 * PER_CARD)
const STOPS = Array.from({ length: LAST + 1 }, (_, k) => REACH * (1 - (2 * k) / LAST))
const POSES = STOPS.map(exactPose)
const VEILS = { light: STOPS.map((d) => veilAt(d, "light")), dark: STOPS.map((d) => veilAt(d, "dark")) }

function veilAt(d: number, theme: Theme) {
  return DIM[theme] * curve(Math.min(Math.abs(d), REACH))
}

const f = (v: number, digits = 3) => {
  const s = v.toFixed(digits)
  // Avoids "-0.000", which would read differently on the server and client
  return Number(s) === 0 ? "0" : s
}

// Every keyframe lists the same functions in the same order, so the browser
// interpolates each number on its own, in a straight line, as poseAt() does
export function poseTransform(p: Pose) {
  return `translate3d(${f(p.x, 2)}%,${f(p.y, 2)}%,0) rotate(${f(p.rz, 2)}deg) scale(${f(p.sx, 4)},${f(p.sy, 4)})`
}

// Where d falls in the keyframes: the keyframe before it, and how far on
function locate(d: number) {
  const last = STOPS.length - 1
  const k = Math.min(last, Math.max(0, ((REACH - d) / (2 * REACH)) * last))
  const i = Math.min(last - 1, Math.floor(k))
  return { i, u: k - i }
}

// The pose and the veil's opacity at any distance from the middle,
// interpolated exactly as the browser interpolates the keyframes. With reduced
// motion cards only dim: nothing turns or leans as the strip scrolls.
export function poseAt(d: number, theme: Theme, still = false): { pose: Pose; veil: number } {
  const { i, u } = locate(d)
  const mix = (p: number, q: number) => p + (q - p) * u
  const veil = mix(VEILS[theme][i], VEILS[theme][i + 1])
  if (still) return { pose: STILL, veil }
  const a = POSES[i]
  const b = POSES[i + 1]
  return {
    pose: { x: mix(a.x, b.x), y: mix(a.y, b.y), rz: mix(a.rz, b.rz), sx: mix(a.sx, b.sx), sy: mix(a.sy, b.sy) },
    veil,
  }
}

const percent = (k: number) => `${f((k / (STOPS.length - 1)) * 100, 2)}%`

// The keyframes for one card's trip along the strip: its pose, and its veil
// for each theme, kept apart so the theme can swap one without the other
export function poseKeyframes() {
  const pose = POSES.map((p, k) => `${percent(k)}{transform:${poseTransform(p)}}`).join("")
  const veil = (theme: Theme) => VEILS[theme].map((o, k) => `${percent(k)}{opacity:${f(o)}}`).join("")
  return [
    `@keyframes rbn-pose{${pose}}`,
    `@keyframes rbn-veil{${veil("light")}}`,
    `@keyframes rbn-veil-dark{${veil("dark")}}`,
  ].join("\n")
}
