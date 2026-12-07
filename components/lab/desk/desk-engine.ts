// The desk's physics. Every card is a body: it lies still, or it's held by a
// finger or a pointer, or it slides after being thrown, or it travels
// somewhere it's been sent (dropping in, tidying, scattering, being swept into
// a pile). One requestAnimationFrame loop steps them all and writes each
// card's transform straight to its style, so React never re-renders while
// cards move. Frame to frame only transform and opacity change, so the
// browser moves layers it has already drawn rather than laying out or
// repainting anything; the rest (a card coming to the top of the pile, its
// lifted shadow being drawn at all) changes once per pick-up or put-down. The
// loop stops as soon as everything is still.

import { clamp, deskBounds, extents, keepOnDesk, type CardSize, type DeskSize, type Pose } from "./layout"

type Mode = "rest" | "held" | "free" | "tween"

// A trip somewhere: dropping in, gliding into the grid or the pile, being
// tossed, or being slid along by an arrow key
interface Tween {
  kind: "drop" | "glide" | "toss" | "nudge"
  from: Pose
  to: Pose
  // When it sets off (performance.now ms) and how long it takes
  at: number
  dur: number
  // How high it lifts off the table on the way
  hop: number
}

interface Hold {
  // The point it was picked up by, from its middle, in the card's own terms
  // (before it's turned or scaled)
  gx: number
  gy: number
  // Where the pointer is, and where it was last frame (table px)
  px: number
  py: number
  lx: number
  ly: number
  // The pointer's speed, smoothed (px/s)
  vx: number
  vy: number
  // Recent pointer positions, to tell how fast it was let go
  samples: { t: number; x: number; y: number }[]
}

interface Body {
  x: number
  y: number
  r: number
  s: number
  vx: number
  vy: number
  vr: number
  // Height above the table: 0 lying on it, 1 picked up. It decides how much
  // bigger the card looks and how strong its lifted shadow is.
  h: number
  vh: number
  hTo: number
  // Size springs back to 1 when a card is picked up out of the tidy grid
  sTo: number
  vs: number
  mode: Mode
  tween: Tween | null
  hold: Hold | null
  z: number
  // Where it was in the pile before it was brought up for a moment (while it
  // has keyboard focus), so it can go back there
  zBefore: number | null
  // Opacity: 0 until it has dropped onto the table
  alpha: number
  // Let go from a height and not landed yet, so it can nudge what's under it
  falling: boolean
  fallSpeed: number
}

export interface DeskEls {
  card: HTMLElement
  // A deeper shadow, faded in as the card lifts
  shadow: HTMLElement | null
  // An icon pack's download tag, which doesn't shrink as far as its card
  tag: HTMLElement | null
}

export interface DeskCallbacks {
  // A card has come to rest (after being held, thrown or sent somewhere)
  onRest?: (i: number) => void
  // The last card to drop in has landed
  onDropped?: () => void
}

const SUBSTEP = 1 / 240
const LIFT_SCALE = 0.045 // how much bigger a card looks when it's picked up
const DEG = 180 / Math.PI

// Sliding on the table: a drag that grows with speed, plus a steady rub that
// brings it to a definite stop rather than creeping on forever
const DRAG = 2.6 // per second
const RUB = 520 // px/s²
const SPIN_DRAG = 3.2
const SPIN_RUB = 170 // deg/s²
const MAX_SPEED = 3800 // px/s
const MAX_SPIN = 540 // deg/s
// Bouncing off the table's edges: the share of speed it keeps, and how much
// the edge's grip sets it spinning
const BOUNCE = 0.42
const EDGE_GRIP = 0.05
// No card ends up turned further than this either way, so the work stays the
// right way up to look at
const MAX_TURN = 22

// Springs: picked up and put down (a touch of bounce), and size
const LIFT = { k: 420, c: 29 }
const SIZE = { k: 320, c: 36 }

// How readily a held card swings round so its middle trails behind the point
// it's held by, the way a photo does when you pull it by a corner. Kept low:
// a short drag turns it a little, and only a long one swings it right round.
const SWING = 0.18
// The smallest an icon pack's tag gets when its card shrinks into the grid,
// so it can still be read and tapped
const TAG_MIN = 0.85
// Swept into the drawing pile, a card is too small for its tag to make sense,
// so the tag fades out as the card shrinks past these sizes
const TAG_FADE = [0.55, 0.62]
// How far past the table's edge a held card can be pulled, at most (px)
const STRETCH = 120

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3

// A spring's journey from 0 to 1, settling by t = 1 with a little overshoot,
// so cards gliding into the grid snap into place
function settle(t: number) {
  if (t >= 1) return 1
  const z = 0.74
  const w = 9.5
  const wd = w * Math.sqrt(1 - z * z)
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t))
}

// The height of a card dropping in: it falls, speeding up, lands at 60% of the
// way, bounces once a little, and settles
const LAND_AT = 0.6
function fallHeight(p: number, from: number) {
  if (p < LAND_AT) return from * (1 - (p / LAND_AT) ** 2)
  const q = (p - LAND_AT) / (1 - LAND_AT)
  return 0.32 * Math.sin(Math.PI * q) * (1 - q)
}

// Rubber-bands a pull past an edge: the further it goes, the harder it gets
function stretch(over: number) {
  if (over <= 0) return over
  return (1 - 1 / ((over * 0.55) / STRETCH + 1)) * STRETCH
}

// The turn a spin will add before friction stops it (degrees, signed)
function spinTravel(w: number) {
  const a = Math.abs(w)
  if (a < 1e-3) return 0
  const t = Math.log(1 + (SPIN_DRAG * a) / SPIN_RUB) / SPIN_DRAG
  return Math.sign(w) * Math.max(0, (a - SPIN_RUB * t) / SPIN_DRAG)
}

// The biggest spin, up to w, that leaves a card at r no more than MAX_TURN
// turned once it stops
function capSpin(r: number, w: number) {
  const limit = Math.sign(w) * MAX_TURN - r
  if (Math.sign(limit) !== Math.sign(w)) return 0
  if (Math.abs(spinTravel(w)) <= Math.abs(limit)) return w
  let lo = 0
  let hi = Math.abs(w)
  for (let k = 0; k < 18; k++) {
    const mid = (lo + hi) / 2
    if (Math.abs(spinTravel(mid)) > Math.abs(limit)) hi = mid
    else lo = mid
  }
  return Math.sign(w) * lo
}

function rotate(x: number, y: number, deg: number): [number, number] {
  const a = deg / DEG
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [x * c - y * s, x * s + y * c]
}

function body(): Body {
  return {
    x: 0,
    y: 0,
    r: 0,
    s: 1,
    vx: 0,
    vy: 0,
    vr: 0,
    h: 0,
    vh: 0,
    hTo: 0,
    sTo: 1,
    vs: 0,
    mode: "rest",
    tween: null,
    hold: null,
    z: 1,
    zBefore: null,
    alpha: 0,
    falling: false,
    fallSpeed: 0,
  }
}

export class DeskEngine {
  readonly n: number
  private els: DeskEls[]
  private cb: DeskCallbacks
  private bodies: Body[]
  private size: DeskSize = { W: 800, H: 600, top: 58, cards: [] }
  private reduced = false
  private raf = 0
  private last = 0
  private topZ = 0
  private dropping = false
  // Swept into the little pile in the corner while someone draws on a phone
  private piled = false
  // What was last written to each card's style, so unchanged values aren't
  // written again
  private written: {
    t: string
    o: string
    z: string
    pe: string
    st: string
    so: string
    sv: string
    tt: string
    to: string
    tpe: string
  }[]

  constructor(els: DeskEls[], cb: DeskCallbacks) {
    this.n = els.length
    this.els = els
    this.cb = cb
    this.bodies = els.map(() => body())
    this.written = els.map(() => ({ t: "", o: "", z: "", pe: "", st: "", so: "", sv: "", tt: "", to: "", tpe: "" }))
  }

  // ---- reading -------------------------------------------------------------

  pose(i: number): Pose {
    const b = this.bodies[i]
    return { x: b.x, y: b.y, r: b.r, s: b.s }
  }

  poses() {
    return this.bodies.map((_, i) => this.pose(i))
  }

  // Where each card is headed: the end of its trip if it's on one, otherwise
  // where it is
  targets() {
    return this.bodies.map((b, i) => (b.mode === "tween" && b.tween ? { ...b.tween.to } : this.pose(i)))
  }

  // Whether card i has come to rest (rather than being held, thrown or sent
  // somewhere)
  resting(i: number) {
    return this.bodies[i]?.mode === "rest"
  }

  // Cards from the bottom of the pile to the top
  stack() {
    return this.bodies.map((_, i) => i).sort((a, b) => this.bodies[a].z - this.bodies[b].z)
  }

  // ---- setting up ----------------------------------------------------------

  // The table's new size. Whatever is laid out for it comes next (place,
  // travel or retarget), which keeps every card on it.
  setSize(size: DeskSize) {
    this.size = size
    this.renderAll()
  }

  setReduced(reduced: boolean) {
    this.reduced = reduced
  }

  // Swept into the pile (or back out of it). The icon packs' download tags are
  // out of reach, for pointers, the keyboard and screen readers alike, until
  // the cards come back. Set here rather than through React, so putting the
  // pen down or picking it up doesn't draw all seven cards again.
  setPiled(on: boolean) {
    if (this.piled === on) return
    this.piled = on
    for (const el of this.els) {
      if (!el.tag) continue
      if (on) {
        el.tag.tabIndex = -1
        el.tag.setAttribute("aria-hidden", "true")
      } else {
        el.tag.removeAttribute("tabindex")
        el.tag.removeAttribute("aria-hidden")
      }
    }
    this.renderAll()
  }

  // Stacks the cards in this order, bottom first
  setStack(order: number[]) {
    order.forEach((i, k) => {
      this.bodies[i].z = k + 1
      this.bodies[i].zBefore = null
    })
    this.topZ = order.length
    this.renderAll()
  }

  // Puts every card straight at a pose, nothing moving, each kept wholly on
  // the table. Cuts short anything on its way somewhere, a drop-in included.
  place(poses: Pose[], { show = true } = {}) {
    keepOnDesk(poses, this.size).forEach((p, i) => {
      const b = this.bodies[i]
      if (b.mode === "held") return
      Object.assign(b, { x: p.x, y: p.y, r: p.r, s: p.s, sTo: p.s, vs: 0, vx: 0, vy: 0, vr: 0 })
      if (b.tween) Object.assign(b, { h: 0, vh: 0, hTo: 0 })
      b.mode = "rest"
      b.tween = null
      b.falling = false
      if (show) b.alpha = 1
    })
    this.renderAll()
    if (this.dropping) {
      this.dropping = false
      this.cb.onDropped?.()
    }
    this.kick()
  }

  // The table changed size while cards were on their way somewhere: each trip
  // now ends at the new pose instead, and the cards that weren't going
  // anywhere are put straight there
  retarget(poses: Pose[]) {
    keepOnDesk(poses, this.size).forEach((p, i) => {
      const b = this.bodies[i]
      if (b.mode === "held") return
      if (b.mode === "tween" && b.tween) {
        const r = b.tween.to.r + (((p.r - b.tween.to.r + 540) % 360) - 180)
        b.tween.to = { ...p, r }
        return
      }
      Object.assign(b, { x: p.x, y: p.y, r: p.r, s: p.s, sTo: p.s, vs: 0, vx: 0, vy: 0, vr: 0 })
      b.mode = "rest"
      b.falling = false
    })
    this.renderAll()
    this.kick()
  }

  // Whether any card is on its way somewhere
  moving() {
    return this.bodies.some((b) => b.mode === "tween")
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  // ---- sending cards places ------------------------------------------------

  // The first time the desk comes into view: the cards drop onto it one after
  // another, in the order given, each with a little bounce
  dropIn(poses: Pose[], order: number[], stagger = 75) {
    if (this.reduced) {
      this.place(poses)
      this.cb.onDropped?.()
      return
    }
    const fit = keepOnDesk(poses, this.size)
    const now = performance.now()
    this.dropping = true
    order.forEach((i, rank) => {
      const b = this.bodies[i]
      if (b.mode === "held") return
      const to = fit[i]
      // Each falls from a little above and to one side of where it lands,
      // turned a bit more, so they don't all fall the same way
      const side = i % 2 === 0 ? 1 : -1
      const from = { x: to.x + side * 10, y: to.y - 26, r: to.r + side * 7, s: to.s }
      Object.assign(b, { x: from.x, y: from.y, r: from.r, s: from.s, sTo: to.s, alpha: 0 })
      b.mode = "tween"
      b.tween = { kind: "drop", from, to, at: now + rank * stagger, dur: 560, hop: 5 }
    })
    this.kick()
  }

  // Tidying and sweeping into a pile (glide) and scattering (toss): every
  // card travels to its new pose, one after another in the given order
  travel(poses: Pose[], order: number[], kind: "glide" | "toss", stagger: number) {
    if (this.reduced) {
      this.place(poses)
      return
    }
    const fit = keepOnDesk(poses, this.size)
    const now = performance.now()
    order.forEach((i, rank) => {
      const b = this.bodies[i]
      if (b.mode === "held") return
      const to = { ...fit[i] }
      // Turns the short way round
      to.r = b.r + (((to.r - b.r + 540) % 360) - 180)
      b.mode = "tween"
      b.alpha = 1
      b.falling = false
      b.tween = {
        kind,
        from: this.pose(i),
        to,
        at: now + rank * stagger,
        dur: kind === "glide" ? 620 : 720,
        hop: kind === "glide" ? 0.7 : 1.5,
      }
    })
    this.kick()
  }

  // A keyboard nudge: slides a card a little way, staying on the table
  nudge(i: number, dx: number, dy: number) {
    const b = this.bodies[i]
    if (b.mode === "held") return
    // Moved, so it stays on top of the pile when it loses focus
    this.raise(i)
    const from = this.pose(i)
    // A key pressed again (or held down) before the last nudge got there
    // carries on from where that one was going, so none of the way is lost
    const base = b.tween?.kind === "nudge" ? b.tween.to : from
    const e = this.reach(i)
    const { minX, maxX, minY, maxY } = this.bounds()
    const to = {
      ...base,
      x: clamp(base.x + dx, minX + e.hx, Math.max(minX + e.hx, maxX - e.hx)),
      y: clamp(base.y + dy, minY + e.up, Math.max(minY + e.up, maxY - e.down)),
    }
    if (this.reduced) {
      this.place(this.poses().map((p, k) => (k === i ? to : p)))
      return
    }
    b.mode = "tween"
    b.tween = { kind: "nudge", from, to, at: performance.now(), dur: 180, hop: 0 }
    this.kick()
  }

  // Brings a card to the top of the pile. A temporary raise (for keyboard
  // focus) remembers where it was, so lower() can put it back.
  raise(i: number, temporary = false) {
    const b = this.bodies[i]
    if (temporary) {
      if (b.zBefore === null) b.zBefore = b.z
    } else b.zBefore = null
    if (b.z === this.topZ && this.topZ > 0) return
    if (this.topZ > 400) this.compact()
    b.z = ++this.topZ
    this.render(i)
  }

  // Keeps the stacking numbers small: every one in use, including the places
  // that cards raised for a moment will go back to, is renumbered from 1 in
  // the same order
  private compact() {
    const used = new Set<number>()
    for (const b of this.bodies) {
      used.add(b.z)
      if (b.zBefore !== null) used.add(b.zBefore)
    }
    const rank = new Map([...used].sort((a, b) => a - b).map((z, k) => [z, k + 1]))
    for (const b of this.bodies) {
      b.z = rank.get(b.z)!
      if (b.zBefore !== null) b.zBefore = rank.get(b.zBefore)!
    }
    this.topZ = Math.max(...this.bodies.map((b) => b.z))
    this.renderAll()
  }

  // Puts a card that was brought up for a moment back where it was in the pile
  lower(i: number) {
    const b = this.bodies[i]
    if (b.zBefore === null) return
    b.z = b.zBefore
    b.zBefore = null
    this.render(i)
  }

  // A little hop on the spot, to show where a card is
  hop(i: number) {
    const b = this.bodies[i]
    this.raise(i)
    if (this.reduced || b.mode === "held") return
    b.vh += 11
    this.kick()
  }

  // Lifts a card a little off the table (or puts it back down)
  setLift(i: number, h: number) {
    const b = this.bodies[i]
    if (b.mode === "held") return
    b.hTo = h
    if (this.reduced) {
      b.h = h
      b.vh = 0
    }
    this.kick()
  }

  // ---- holding cards -------------------------------------------------------

  // Picks card i up by the point (x, y) on the table
  grab(i: number, x: number, y: number, t: number) {
    const b = this.bodies[i]
    const vs = this.visualScale(b)
    const [gx, gy] = rotate(x - b.x, y - b.y, -b.r)
    b.hold = { gx: gx / vs, gy: gy / vs, px: x, py: y, lx: x, ly: y, vx: 0, vy: 0, samples: [{ t, x, y }] }
    b.mode = "held"
    b.tween = null
    b.alpha = 1
    b.vx = b.vy = 0
    b.vr = 0
    b.hTo = 1
    b.sTo = 1
    b.falling = false
    if (this.reduced) {
      b.h = 1
      b.vh = 0
      b.s = 1
      b.vs = 0
    }
    this.raise(i)
    this.kick()
  }

  drag(i: number, x: number, y: number, t: number) {
    const g = this.bodies[i].hold
    if (!g) return
    g.px = x
    g.py = y
    g.samples.push({ t, x, y })
    if (g.samples.length > 16) g.samples.shift()
    this.kick()
  }

  // Lets go: the card carries on at the speed it was moving (unless it was
  // held still at the end), spinning as it was, and slides to a stop
  release(i: number, t: number, cancelled = false) {
    const b = this.bodies[i]
    const g = b.hold
    if (!g) return
    b.hold = null
    let vx = 0
    let vy = 0
    if (!cancelled && !this.reduced) {
      const lastSample = g.samples[g.samples.length - 1]
      // A pause before letting go means it was put down, not thrown
      if (t - lastSample.t < 60) {
        const first = g.samples.find((s) => lastSample.t - s.t <= 90) ?? lastSample
        const dt = (lastSample.t - first.t) / 1000
        if (dt > 0.012) {
          vx = (lastSample.x - first.x) / dt
          vy = (lastSample.y - first.y) / dt
        }
      }
    }
    const speed = Math.hypot(vx, vy)
    if (speed > MAX_SPEED) {
      vx *= MAX_SPEED / speed
      vy *= MAX_SPEED / speed
    }
    b.vx = vx
    b.vy = vy
    b.vr = this.reduced || cancelled ? 0 : capSpin(b.r, clamp(b.vr, -MAX_SPIN, MAX_SPIN))
    b.hTo = 0
    b.mode = "free"
    b.falling = !this.reduced
    b.fallSpeed = Math.min(speed, MAX_SPEED)
    if (this.reduced) {
      b.h = 0
      b.vh = 0
      // Pulled off the edge: back on, without sliding
      this.pushInside(i)
    }
    this.kick()
  }

  // ---- the loop ------------------------------------------------------------

  kick() {
    if (this.raf) return
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    this.raf = 0
    // A long gap (a tab in the background) counts as one short step
    const dt = clamp((now - this.last) / 1000, 0, 0.05)
    this.last = now
    let busy = false
    let stillDropping = false

    for (let i = 0; i < this.n; i++) {
      const b = this.bodies[i]
      if (b.mode === "held") {
        this.stepHeld(i, dt)
        busy = true
      } else if (b.mode === "tween") {
        this.stepTween(i, now)
        busy = true
        if (b.tween?.kind === "drop") stillDropping = true
      } else if (b.mode === "free") {
        this.stepFree(i, dt)
        busy = true
      } else if (this.outside(i) > 0.5) {
        // Lying past an edge (the table got smaller under it): slides back on
        b.mode = "free"
        busy = true
      }

      if (b.mode !== "tween") {
        // Height and size, on springs
        const steps = Math.max(1, Math.ceil(dt / SUBSTEP))
        const h = dt / steps
        for (let k = 0; k < steps; k++) {
          b.vh += (-LIFT.k * (b.h - b.hTo) - LIFT.c * b.vh) * h
          b.h += b.vh * h
          b.vs += (-SIZE.k * (b.s - b.sTo) - SIZE.c * b.vs) * h
          b.s += b.vs * h
        }
        if (Math.abs(b.h - b.hTo) < 0.002 && Math.abs(b.vh) < 0.02) {
          b.h = b.hTo
          b.vh = 0
        } else busy = true
        if (Math.abs(b.s - b.sTo) < 0.0005 && Math.abs(b.vs) < 0.005) {
          b.s = b.sTo
          b.vs = 0
        } else busy = true
        // Landed after being let go: whatever it fell onto gets a little shove
        if (b.falling && b.h < 0.12 && b.vh < 0) {
          b.falling = false
          this.land(i)
        }
      }
      this.render(i)
    }

    if (this.dropping && !stillDropping) {
      this.dropping = false
      this.cb.onDropped?.()
    }
    if (busy) this.kick()
  }

  private stepHeld(i: number, dt: number) {
    const b = this.bodies[i]
    const g = b.hold!
    if (dt <= 0) return
    // The pointer's speed, smoothed over a few frames
    const a = 1 - Math.exp(-dt / 0.05)
    g.vx += ((g.px - g.lx) / dt - g.vx) * a
    g.vy += ((g.py - g.ly) / dt - g.vy) * a
    g.lx = g.px
    g.ly = g.py

    const vs = this.visualScale(b)
    if (!this.reduced) {
      // Where its middle is from the point it's held by, as it's turned now
      const [ox, oy] = rotate(g.gx * vs, g.gy * vs, b.r)
      const dx = -ox
      const dy = -oy
      // It swings so that its middle trails behind that point. Held near the
      // middle it hardly turns; held by a corner it swings round.
      const soft = (this.card(i).w * 0.3) ** 2
      let spin = (SWING * (g.vx * dy - g.vy * dx) * DEG) / (dx * dx + dy * dy + soft)
      // ...but not past MAX_TURN, so the work stays readable
      if (spin > 0 && b.r > MAX_TURN - 12) spin *= clamp((MAX_TURN - b.r) / 12, 0, 1)
      if (spin < 0 && b.r < -MAX_TURN + 12) spin *= clamp((b.r + MAX_TURN) / 12, 0, 1)
      b.vr += (spin - b.vr) * (1 - Math.exp(-dt / 0.06))
      b.r += b.vr * dt
    }

    // Then its middle goes wherever puts the held point under the pointer,
    // stretching rather than leaving the table if it's pulled off the edge
    const [ox, oy] = rotate(g.gx * vs, g.gy * vs, b.r)
    let x = g.px - ox
    let y = g.py - oy
    const e = this.reach(i)
    const { minX, maxX, minY, maxY } = this.bounds()
    if (x - e.hx < minX) x = minX + e.hx - stretch(minX + e.hx - x)
    if (x + e.hx > maxX) x = maxX - e.hx + stretch(x + e.hx - maxX)
    if (y - e.up < minY) y = minY + e.up - stretch(minY + e.up - y)
    if (y + e.down > maxY) y = maxY - e.down + stretch(y + e.down - maxY)
    b.x = x
    b.y = y
  }

  private stepFree(i: number, dt: number) {
    const b = this.bodies[i]
    const steps = Math.max(1, Math.ceil(dt / SUBSTEP))
    const h = dt / steps
    const { minX, maxX, minY, maxY } = this.bounds()
    let out = 0
    for (let k = 0; k < steps; k++) {
      // Friction
      const speed = Math.hypot(b.vx, b.vy)
      if (speed > 0) {
        const next = Math.max(0, speed - (DRAG * speed + RUB) * h)
        b.vx *= next / speed
        b.vy *= next / speed
      }
      const spin = Math.abs(b.vr)
      if (spin > 0) b.vr = Math.sign(b.vr) * Math.max(0, spin - (SPIN_DRAG * spin + SPIN_RUB) * h)
      // Too far turned (a hard knock off an edge): eased back
      if (Math.abs(b.r) > MAX_TURN) b.vr -= (b.r - Math.sign(b.r) * MAX_TURN) * 30 * h

      b.x += b.vx * h
      b.y += b.vy * h
      b.r += b.vr * h

      // The table's edges. Hitting one bounces it back, softly, and the edge's
      // grip sets it spinning; lying past one (it was let go out there, or
      // the table shrank) eases it back on.
      const e = this.reach(i)
      out = 0
      const left = minX - (b.x - e.hx)
      const right = b.x + e.hx - maxX
      const topOver = minY - (b.y - e.up)
      const bottom = b.y + e.down - maxY
      if (left > 0) {
        out = Math.max(out, left)
        if (b.vx < 0) {
          b.vx = -b.vx * BOUNCE
          b.vr += b.vy * EDGE_GRIP
        } else b.vx = Math.max(b.vx, left * 9)
      } else if (right > 0) {
        out = Math.max(out, right)
        if (b.vx > 0) {
          b.vx = -b.vx * BOUNCE
          b.vr -= b.vy * EDGE_GRIP
        } else b.vx = Math.min(b.vx, -right * 9)
      }
      if (topOver > 0) {
        out = Math.max(out, topOver)
        if (b.vy < 0) {
          b.vy = -b.vy * BOUNCE
          b.vr -= b.vx * EDGE_GRIP
        } else b.vy = Math.max(b.vy, topOver * 9)
      } else if (bottom > 0) {
        out = Math.max(out, bottom)
        if (b.vy > 0) {
          b.vy = -b.vy * BOUNCE
          b.vr += b.vx * EDGE_GRIP
        } else b.vy = Math.min(b.vy, -bottom * 9)
      }
      b.vr = clamp(b.vr, -MAX_SPIN, MAX_SPIN)
    }

    if (Math.hypot(b.vx, b.vy) < 4 && Math.abs(b.vr) < 4 && out < 0.5) {
      b.vx = b.vy = b.vr = 0
      b.mode = "rest"
      this.cb.onRest?.(i)
    }
  }

  private stepTween(i: number, now: number) {
    const b = this.bodies[i]
    const tw = b.tween!
    const p = clamp((now - tw.at) / tw.dur, 0, 1)
    const { from, to } = tw
    let e: number // how far along it is
    let er: number // how far round it has turned
    let h = 0
    switch (tw.kind) {
      case "drop":
        e = easeOutCubic(Math.min(1, p / LAND_AT))
        er = easeOutCubic(Math.min(1, p / 0.8))
        h = fallHeight(p, tw.hop)
        b.alpha = now < tw.at ? 0 : Math.min(1, p / 0.16)
        break
      case "glide":
        e = er = settle(p)
        // Lifted on the way, set down just before it arrives
        h = tw.hop * Math.sin(Math.PI * Math.min(1, p / 0.72))
        break
      case "toss":
        // Off fast and slowing, like something slid across a table; in the
        // air for the first part of the way
        e = er = easeOutCubic(p)
        h = tw.hop * Math.sin(Math.PI * Math.min(1, p / 0.42))
        break
      default:
        e = er = easeOutCubic(p)
    }
    b.x = from.x + (to.x - from.x) * e
    b.y = from.y + (to.y - from.y) * e
    b.r = from.r + (to.r - from.r) * er
    b.s = from.s + (to.s - from.s) * e
    b.sTo = to.s
    b.h = h
    b.vh = 0
    if (p >= 1) {
      Object.assign(b, { x: to.x, y: to.y, r: to.r, s: to.s, h: 0, vh: 0, hTo: 0, vs: 0 })
      b.mode = "rest"
      b.tween = null
      b.alpha = 1
      this.cb.onRest?.(i)
    }
  }

  // A card set down on others gives the ones it lands on a little shove, away
  // from it: harder the more it covers them and the faster it was thrown
  private land(i: number) {
    if (this.reduced) return
    const a = this.bodies[i]
    const force = 36 + Math.min(1, a.fallSpeed / 1600) * 90
    for (let j = 0; j < this.n; j++) {
      const b = this.bodies[j]
      if (j === i || b.z > a.z || (b.mode !== "rest" && b.mode !== "free")) continue
      const dx = b.x - a.x
      const dy = b.y - a.y
      const w = (this.card(i).w + this.card(j).w) / 2
      const h = (this.card(i).h + this.card(j).h) / 2
      const cover = 1 - Math.max(Math.abs(dx) / w, Math.abs(dy) / h)
      if (cover <= 0.08) continue
      const d = Math.hypot(dx, dy) || 1
      const f = force * cover
      b.vx += (dx / d) * f
      b.vy += (dy / d) * f
      b.vr += (dx * dy >= 0 ? 1 : -1) * cover * 14
      b.mode = "free"
    }
    this.kick()
  }

  // ---- geometry ------------------------------------------------------------

  private bounds() {
    return deskBounds(this.size)
  }

  private visualScale(b: Body) {
    return b.s * (1 + LIFT_SCALE * b.h)
  }

  private card(i: number): CardSize {
    return this.size.cards[i] ?? { w: 240, h: 300, tag: 0 }
  }

  // How far a card reaches from its middle, as it's turned and sized now. Its
  // tag hardly shrinks with it, so that part is counted at full size.
  private reach(i: number) {
    const b = this.bodies[i]
    const c = this.card(i)
    const vs = this.visualScale(b)
    return extents(c.w * vs, c.h * vs, b.r, c.tag)
  }

  // How far a card lies past the table's edge (0 if it's on it)
  private outside(i: number) {
    const b = this.bodies[i]
    const e = this.reach(i)
    const { minX, maxX, minY, maxY } = this.bounds()
    return Math.max(0, minX - (b.x - e.hx), b.x + e.hx - maxX, minY - (b.y - e.up), b.y + e.down - maxY)
  }

  private pushInside(i: number) {
    const b = this.bodies[i]
    const e = this.reach(i)
    const { minX, maxX, minY, maxY } = this.bounds()
    b.x = clamp(b.x, minX + e.hx, Math.max(minX + e.hx, maxX - e.hx))
    b.y = clamp(b.y, minY + e.up, Math.max(minY + e.up, maxY - e.down))
  }

  // ---- writing to the page -------------------------------------------------

  private renderAll() {
    for (let i = 0; i < this.n; i++) this.render(i)
  }

  private render(i: number) {
    const b = this.bodies[i]
    const el = this.els[i]
    if (!el) return
    const w = this.written[i]
    const c = this.card(i)
    const sc = this.visualScale(b)
    const t = `translate3d(${(b.x - c.w / 2).toFixed(2)}px,${(b.y - c.h / 2).toFixed(2)}px,0) rotate(${b.r.toFixed(2)}deg) scale(${sc.toFixed(4)})`
    if (w.t !== t) el.card.style.transform = w.t = t
    const o = b.alpha >= 1 ? "1" : b.alpha.toFixed(3)
    if (w.o !== o) el.card.style.opacity = w.o = o
    const z = String(b.z)
    if (w.z !== z) el.card.style.zIndex = w.z = z
    // Out of reach until it starts to drop in (its CSS starts it so): before
    // then the table looks empty, so nothing on it should take a press, a
    // click or a hover
    const shown = b.alpha > 0
    const pe = shown ? "auto" : "none"
    if (w.pe !== pe) el.card.style.pointerEvents = w.pe = pe

    if (el.shadow) {
      // The lifted shadow fades in as the card rises; tossed higher than
      // that, it falls further away and softer
      const above = Math.max(0, b.h - 1)
      const so = clamp(b.h, 0, 1) * (1 - Math.min(0.5, above * 0.12))
      // It isn't drawn at all while the card lies still and flat, so seven
      // big soft shadows aren't kept ready for nothing. While the card moves
      // it stays drawn, even when it touches down and bounces, because
      // switching it on and off costs a repaint each time. Nor is it drawn
      // while the cards first drop in: seven big soft shadows at once were
      // half of what the browser had to draw then, and a card shrinking
      // down onto the table reads as falling without one.
      const still = b.mode === "rest" && b.vh === 0
      const sv = b.tween?.kind !== "drop" && (so > 0.002 || !still) ? "visible" : "hidden"
      if (w.sv !== sv) el.shadow.style.visibility = w.sv = sv
      if (sv === "visible") {
        const st = above > 0 ? `translate3d(0,${(above * 7).toFixed(1)}px,0) scale(${(1 + above * 0.035).toFixed(3)})` : ""
        const os = so.toFixed(3)
        if (w.so !== os) el.shadow.style.opacity = w.so = os
        if (w.st !== st) el.shadow.style.transform = w.st = st
      }
    }

    if (el.tag) {
      // The tag shrinks with its card into the grid, but not past TAG_MIN. It
      // keeps a transform at full size too (as its CSS starts it with), since
      // going between none and a scale makes the browser lay the page out.
      const k = Math.max(1, TAG_MIN / b.s)
      const tt = `scale(${k.toFixed(3)})`
      if (w.tt !== tt) el.tag.style.transform = w.tt = tt
      // ...and fades out when the card is swept into the little drawing pile
      const fade = clamp((b.s - TAG_FADE[0]) / (TAG_FADE[1] - TAG_FADE[0]), 0, 1)
      const to = fade >= 1 ? "1" : fade.toFixed(3)
      if (w.to !== to) el.tag.style.opacity = w.to = to
      // It takes presses once its card is there, and not while it's piled up.
      // (It's a link of its own, so it says so itself rather than going by
      // its card's.)
      const tpe = shown && !this.piled ? "auto" : "none"
      if (w.tpe !== tpe) el.tag.style.pointerEvents = w.tpe = tpe
    }
  }
}
