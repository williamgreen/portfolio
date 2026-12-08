// The board's physics. Every card is a body: it lies still, or it's held by
// a pointer, or it slides after being thrown, or it glides a short way after
// an arrow key. One requestAnimationFrame loop steps whichever are moving and
// writes each one's transform straight to its style, so React never renders
// while cards move, and the loop stops as soon as everything is still. Frame
// to frame only transform and opacity change, so the browser moves layers
// it has already drawn rather than laying anything out or painting it again.
//
// The cards' arrival is the one thing not stepped here: it's handed to the
// browser as an animation (element.animate), which runs on the compositor,
// so it stays smooth even while the page is still busy loading around it.

import { EDGE, keepOn, reach, type BoardSize, type Pose } from "./layout"

type Mode = "rest" | "held" | "free" | "glide"

interface Hold {
  // The point it was picked up by, from its middle, in the card's own terms
  // (before it's turned or grown), so it stays under the pointer
  gx: number
  gy: number
  // Where the pointer is (board px), and where it was last frame
  px: number
  py: number
  lx: number
  // The pointer's sideways speed, smoothed (px/s), which tilts the card
  vx: number
  // Recent pointer positions, to tell how fast it was let go
  samples: { t: number; x: number; y: number }[]
  // Where it lay when it was picked up, for a tap that only lifted it (see
  // putBack)
  from: Pose
}

interface Glide {
  from: Pose
  to: Pose
  at: number
  dur: number
}

interface Body {
  x: number
  y: number
  // The turn it's drawn at: the turn it settles at, plus its tilt while held
  r: number
  turn: number
  tilt: number
  vr: number
  // Sliding speed (px/s)
  vx: number
  vy: number
  // Height off the board: 1 picked up, 0 lying on it. It grows the card a
  // little and fades its deeper shadow in.
  h: number
  vh: number
  hTo: number
  // Risen a little under a mouse: 1 risen, 0 not
  rise: number
  vRise: number
  riseTo: number
  mode: Mode
  hold: Hold | null
  glide: Glide | null
  z: number
  // Where it was in the stack before it was brought up for a moment (while
  // it has keyboard focus), so it can go back there
  zBefore: number | null
  // Shown once it has arrived; hidden while it's open (lifted off the board
  // into the open view), and while the open card, back down, still lies over
  // it (covered: by then it's back in reach)
  shown: boolean
  away: boolean
  covered: boolean
  arrival: Animation | null
}

export interface CardEls {
  // The card, moved by its transform
  card: HTMLElement
  // Its deeper shadow, faded in while it's lifted
  lift: HTMLElement | null
}

export interface EngineCallbacks {
  // A card that was moved (held, thrown or nudged) has come to rest
  onRest?: (i: number) => void
}

const SUBSTEP = 1 / 240
const DEG = Math.PI / 180

// Picked up, a card grows by this share
const LIFT_SCALE = 0.03
// Under a mouse it rises this far (px)
const RISE = 2
// While held it tilts with its sideways speed, up to this far either way
// (degrees): all of it at 1400px/s
const MAX_TILT = 2.5
const TILT_PER_SPEED = MAX_TILT / 1400
// Let go, it keeps this share of its tilt in the turn it settles at, so a
// throw leaves it lying a little differently; but never turned further than
// MAX_TURN, so the work stays the right way up to look at
const KEEP_TILT = 0.6
const MAX_TURN = 4

// Sliding: a drag that grows with speed, plus a steady rub that brings it to
// a definite stop rather than creeping on. A flick at 1000px/s slides about
// 200px.
const DRAG = 3 // per second
const RUB = 650 // px/s²
const MAX_SPEED = 2600 // px/s
// Bouncing off the board's edges: the share of its speed a card keeps, and
// how much the edge's grip changes the turn it settles at (degrees per px/s
// along the edge, at most 1.5 degrees a knock)
const BOUNCE = 0.4
const GRIP = 1 / 1400
// Lying past an edge (let go out there, or the board shrank under it), it
// slides back on at this many px/s for every px it's over
const RETURN = 14
// How far past the board's edge a held card can be pulled, at most (px).
// Pulled further, it hangs back, the way a rubber band does.
const STRETCH = 28
// A tapped card goes back to where it lay over this long (ms), while it
// settles back down (see putBack)
const PUT_BACK_MS = 180

// Springs (stiffness, damping), all with no overshoot to speak of, bar the
// turn's, which gives a little as it settles
const LIFT = { k: 520, c: 46 }
const RISE_SPRING = { k: 900, c: 60 }
const TURN = { k: 140, c: 19 }

const easeOut = (t: number) => 1 - (1 - t) ** 3
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

function rotate(x: number, y: number, deg: number): [number, number] {
  const c = Math.cos(deg * DEG)
  const s = Math.sin(deg * DEG)
  return [x * c - y * s, x * s + y * c]
}

// Rubber-bands a pull past an edge: the further it goes, the harder it gets
function stretch(over: number) {
  return (1 - 1 / ((over * 0.6) / STRETCH + 1)) * STRETCH
}

function body(): Body {
  return {
    x: 0,
    y: 0,
    r: 0,
    turn: 0,
    tilt: 0,
    vr: 0,
    vx: 0,
    vy: 0,
    h: 0,
    vh: 0,
    hTo: 0,
    rise: 0,
    vRise: 0,
    riseTo: 0,
    mode: "rest",
    hold: null,
    glide: null,
    z: 1,
    zBefore: null,
    shown: false,
    away: false,
    covered: false,
    arrival: null,
  }
}

export class BoardEngine {
  readonly n: number
  private els: CardEls[]
  private cb: EngineCallbacks
  private bodies: Body[]
  private size: BoardSize = { W: 624, H: 440, cw: 234, ch: 175.5 }
  private reduced = false
  private raf = 0
  private last = 0
  private topZ = 0
  // What was last written to each card's style, so unchanged values aren't
  // written again
  private written: { t: string; o: string; z: string; pe: string; lo: string; lv: string }[]

  constructor(els: CardEls[], cb: EngineCallbacks = {}) {
    this.n = els.length
    this.els = els
    this.cb = cb
    this.bodies = els.map(() => body())
    this.written = els.map(() => ({ t: "", o: "", z: "", pe: "", lo: "", lv: "" }))
  }

  // ---- reading ---------------------------------------------------------------

  // Where each card lies, or is headed if it's gliding somewhere
  poses(): Pose[] {
    return this.bodies.map((b) => (b.mode === "glide" && b.glide ? { ...b.glide.to } : { x: b.x, y: b.y, r: b.r }))
  }

  // Where a card is drawn right now, as the open view needs it to lift off
  // from: its middle, its turn and how much it has grown
  drawn(i: number) {
    const b = this.bodies[i]
    return { x: b.x, y: b.y - RISE * b.rise, r: b.r, s: 1 + LIFT_SCALE * b.h }
  }

  // Cards from the bottom of the stack to the top (going by where each one
  // belongs, not where it's been brought up to for a moment)
  stack() {
    const z = (i: number) => this.bodies[i].zBefore ?? this.bodies[i].z
    return this.bodies.map((_, i) => i).sort((a, b) => z(a) - z(b))
  }

  held() {
    return this.bodies.some((b) => b.mode === "held")
  }

  // Whether every card is lying still
  still() {
    return this.bodies.every((b) => b.mode === "rest")
  }

  // ---- setting up --------------------------------------------------------------

  setReduced(reduced: boolean) {
    this.reduced = reduced
  }

  // The board has a new size. Cards keep their places in proportion to it,
  // and any that would now hang off an edge are moved back on.
  setSize(size: BoardSize) {
    const prev = this.size
    this.size = size
    const kx = size.W / prev.W
    const ky = size.H / prev.H
    const kc = size.cw / prev.cw
    for (const b of this.bodies) {
      b.x *= kx
      b.y *= ky
      if (b.hold) {
        b.hold.gx *= kc
        b.hold.gy *= kc
        b.hold.from = keepOn({ ...b.hold.from, x: b.hold.from.x * kx, y: b.hold.from.y * ky }, size)
      }
      if (b.glide) {
        b.glide.from = { ...b.glide.from, x: b.glide.from.x * kx, y: b.glide.from.y * ky }
        b.glide.to = keepOn({ ...b.glide.to, x: b.glide.to.x * kx, y: b.glide.to.y * ky }, size)
      }
      if (b.mode === "rest") Object.assign(b, keepOn({ x: b.x, y: b.y, r: b.r }, size))
    }
    this.renderAll()
    this.kick()
  }

  // Puts every card straight at a pose, nothing moving (except a card in
  // hand, which stays in hand: the pose is where it goes if it was only
  // tapped)
  place(poses: Pose[]) {
    poses.forEach((p, i) => {
      const b = this.bodies[i]
      if (!b) return
      const at = keepOn(p, this.size)
      if (b.mode === "held") {
        if (b.hold) b.hold.from = at
        return
      }
      Object.assign(b, { x: at.x, y: at.y, r: at.r, turn: at.r, tilt: 0, vr: 0, vx: 0, vy: 0 })
      b.mode = "rest"
      b.glide = null
    })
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

  destroy() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    for (const b of this.bodies) b.arrival?.cancel()
  }

  // ---- arriving ------------------------------------------------------------------

  // Every card simply there, without arriving (with reduced motion). Until
  // this or arrive() is called, the cards are out of sight and out of reach.
  show() {
    for (const b of this.bodies) b.shown = true
    this.renderAll()
  }

  // The first time the board comes into view: the cards settle onto it one
  // after another, in the order given, each from a few px above and a touch
  // bigger, fading in. Quiet: all of them are down within about 600ms.
  arrive(order: number[], { stagger = 70, duration = 390, drop = 6, grow = 0.025 } = {}) {
    order.forEach((i, rank) => {
      const b = this.bodies[i]
      if (b.shown) return
      b.shown = true
      const el = this.els[i]?.card
      if (this.reduced || !el || typeof el.animate !== "function") {
        this.render(i)
        return
      }
      const to = this.transform(i)
      const from = this.transform(i, { dy: -drop, grow })
      // Until its turn comes it's held at the first frame (fill: backwards),
      // so it stays out of sight; once it's down, its own style takes over
      b.arrival = el.animate(
        [
          { transform: from, opacity: 0 },
          { transform: to, opacity: 1 },
        ],
        { duration, delay: rank * stagger, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" },
      )
      const done = () => {
        if (b.arrival) {
          b.arrival = null
          this.render(i)
        }
      }
      b.arrival.addEventListener("finish", done)
      b.arrival.addEventListener("cancel", done)
      this.render(i)
    })
  }

  // Whether every card has arrived
  arrived() {
    return this.bodies.every((b) => b.shown && !b.arrival)
  }

  // Brings a card that's still on its way down straight to rest, as anything
  // that moves it or opens it needs
  private land(i: number) {
    this.bodies[i].arrival?.finish()
  }

  // ---- the open view -------------------------------------------------------------

  // Hides a card while it's open (it has been lifted off the board into the
  // open view), and shows it again once it's back. Back but covered, it's
  // still hidden, under the open card lingering over it (see BoardOpen's
  // close), but a pointer can reach it again, as it's what's seen there.
  setAway(i: number, away: boolean, covered = false) {
    const b = this.bodies[i]
    if (!b) return
    this.land(i)
    // Lifted off, it comes to rest at once where it was going, out of sight.
    // The open card goes back down onto it where it lies when it closes, and
    // one opened while it was still settling (a tap lifts it a moment and
    // puts it back: see putBack) would otherwise settle on while it's open,
    // and lie a little way from where the open card, closed straight away,
    // lands.
    if (away) this.rest(i)
    b.away = away
    b.covered = !away && covered
    this.render(i)
  }

  // Brings a card that's still moving straight to rest: at the end of its
  // glide, or where it is if it's sliding, lying flat on the board and not
  // risen (not one in hand: that's where the pointer has it)
  private rest(i: number) {
    const b = this.bodies[i]
    if (b.mode === "held") return
    const moving = b.mode !== "rest"
    if (b.mode === "glide" && b.glide) {
      const to = b.glide.to
      Object.assign(b, { x: to.x, y: to.y, r: to.r })
    } else if (b.mode === "free") Object.assign(b, keepOn({ x: b.x, y: b.y, r: b.turn }, this.size))
    Object.assign(b, { turn: b.r, tilt: 0, vr: 0, vx: 0, vy: 0, h: b.hTo, vh: 0, rise: b.riseTo, vRise: 0 })
    b.mode = "rest"
    b.glide = null
    if (moving) this.cb.onRest?.(i)
  }

  // ---- stacking --------------------------------------------------------------------

  // Brings a card to the top of the stack. A temporary raise (for keyboard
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

  // Puts a card that was brought up for a moment back where it was
  lower(i: number) {
    const b = this.bodies[i]
    if (b.zBefore === null) return
    b.z = b.zBefore
    b.zBefore = null
    this.render(i)
  }

  // Keeps the stacking numbers small, in the same order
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

  // ---- a mouse resting on a card ---------------------------------------------------

  setRise(i: number, on: boolean) {
    const b = this.bodies[i]
    if (!b || b.mode === "held") return
    b.riseTo = on ? 1 : 0
    if (this.reduced) {
      b.rise = b.riseTo
      b.vRise = 0
      this.render(i)
      return
    }
    this.kick()
  }

  // ---- the keyboard ----------------------------------------------------------------

  // An arrow key: slides a card a little way, staying on the board. Pressed
  // again (or held down) before it gets there, it carries on from where it
  // was going, so none of the way is lost.
  nudge(i: number, dx: number, dy: number) {
    const b = this.bodies[i]
    if (b.mode === "held") return
    this.land(i)
    // Moved, it stays on top once it loses focus, as a dragged card does
    this.raise(i)
    const base = b.mode === "glide" && b.glide ? b.glide.to : { x: b.x, y: b.y, r: b.turn }
    const to = keepOn({ x: base.x + dx, y: base.y + dy, r: base.r }, this.size)
    if (this.reduced) {
      Object.assign(b, { x: to.x, y: to.y, r: to.r, turn: to.r, vx: 0, vy: 0, vr: 0 })
      b.mode = "rest"
      b.glide = null
      this.render(i)
      this.cb.onRest?.(i)
      return
    }
    b.glide = { from: { x: b.x, y: b.y, r: b.r }, to, at: performance.now(), dur: 180 }
    b.mode = "glide"
    b.vx = b.vy = 0
    this.kick()
  }

  // ---- holding ---------------------------------------------------------------------

  // Picks card i up by the point (x, y) on the board
  grab(i: number, x: number, y: number, t: number) {
    const b = this.bodies[i]
    this.land(i)
    const from = { x: b.x, y: b.y, r: b.r }
    // Risen under the mouse: it's held from there, rather than dropping back
    // the 2px first
    b.y -= RISE * b.rise
    b.rise = b.vRise = b.riseTo = 0
    // Picked up while still settling from a throw, it's held at the turn
    // it's drawn at, so nothing jumps
    b.turn = b.r
    b.tilt = 0
    b.vr = 0
    const s = 1 + LIFT_SCALE * b.h
    const [gx, gy] = rotate(x - b.x, y - b.y, -b.r)
    b.hold = { gx: gx / s, gy: gy / s, px: x, py: y, lx: x, vx: 0, samples: [{ t, x, y }], from }
    b.mode = "held"
    b.glide = null
    b.vx = b.vy = 0
    b.hTo = 1
    if (this.reduced) {
      b.h = 1
      b.vh = 0
    }
    this.raise(i)
    this.kick()
  }

  drag(i: number, x: number, y: number, t: number) {
    const g = this.bodies[i]?.hold
    if (!g) return
    g.px = x
    g.py = y
    g.samples.push({ t, x, y })
    if (g.samples.length > 12) g.samples.shift()
    this.kick()
  }

  // Lets go: the card carries on at the speed it was moving (unless it was
  // held still at the end, or the browser took the pointer away), slows,
  // and settles at a gentle turn
  release(i: number, t: number, cancelled = false) {
    const b = this.bodies[i]
    const g = b?.hold
    if (!b || !g) return
    b.hold = null
    let vx = 0
    let vy = 0
    if (!cancelled && !this.reduced) {
      const last = g.samples[g.samples.length - 1]
      // A pause before letting go means it was put down, not thrown
      if (t - last.t < 50) {
        const first = g.samples.find((s) => last.t - s.t <= 80) ?? last
        const dt = (last.t - first.t) / 1000
        if (dt > 0.012) {
          vx = (last.x - first.x) / dt
          vy = (last.y - first.y) / dt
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
    b.turn = clamp(b.turn + b.tilt * KEEP_TILT, -MAX_TURN, MAX_TURN)
    b.tilt = 0
    b.hTo = 0
    b.mode = "free"
    if (this.reduced) {
      // Put down where it is, back on the board if it was pulled off it
      Object.assign(b, keepOn({ x: b.x, y: b.y, r: b.turn }, this.size))
      Object.assign(b, { turn: b.r, h: 0, vh: 0, vr: 0, vx: 0, vy: 0 })
      b.mode = "rest"
      this.render(i)
      this.cb.onRest?.(i)
      return
    }
    this.kick()
  }

  // Lets go of a card that was only tapped: a finger rested on it long
  // enough to lift it, then let go near where it landed. A finger rolls a
  // little as it lifts, and a tap isn't a throw, so rather than carrying on
  // at the speed of that roll, it goes back down just where it lay, at the
  // turn it had. (It stays on top of the others, as anything picked up does.)
  putBack(i: number) {
    const b = this.bodies[i]
    const g = b?.hold
    if (!b || !g) return
    b.hold = null
    b.tilt = 0
    b.vx = b.vy = b.vr = 0
    b.hTo = 0
    const to = keepOn(g.from, this.size)
    if (this.reduced) {
      Object.assign(b, { x: to.x, y: to.y, r: to.r, turn: to.r, h: 0, vh: 0 })
      b.mode = "rest"
      this.render(i)
      this.cb.onRest?.(i)
      return
    }
    b.glide = { from: { x: b.x, y: b.y, r: b.r }, to, at: performance.now(), dur: PUT_BACK_MS }
    b.mode = "glide"
    this.kick()
  }

  // ---- the loop ----------------------------------------------------------------------

  // Starts the loop, if it isn't running
  kick() {
    if (this.raf) return
    this.last = 0
    this.raf = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    this.raf = 0
    // Time is only ever measured from one frame's time to the next, never
    // against the clock: a browser can give a frame a time from before the
    // moment it runs, so a step measured from the clock could come out as
    // no time at all, and a card in hand would stop following the pointer.
    // The first frame of a run counts as a 60th of a second, and a long gap
    // (a tab in the background) as one short step.
    const dt = this.last ? clamp((now - this.last) / 1000, 0, 0.05) : 1 / 60
    this.last = now
    let busy = false

    for (let i = 0; i < this.n; i++) {
      const b = this.bodies[i]
      if (b.mode === "held") {
        if (dt > 0) this.stepHeld(b, dt)
        busy = true
      } else if (b.mode === "free") {
        this.stepFree(i, dt)
        busy = true
      } else if (b.mode === "glide") {
        this.stepGlide(i, now)
        busy = true
      }
      if (this.stepSprings(b, dt)) busy = true
      this.render(i)
    }
    // Carries on next frame, keeping this frame's time to measure from
    if (busy && !this.raf) this.raf = requestAnimationFrame(this.tick)
  }

  // Lift and rise, on springs. Says whether either is still moving.
  private stepSprings(b: Body, dt: number) {
    if (b.h === b.hTo && b.vh === 0 && b.rise === b.riseTo && b.vRise === 0) return false
    const steps = Math.max(1, Math.ceil(dt / SUBSTEP))
    const h = dt / steps
    for (let k = 0; k < steps; k++) {
      b.vh += (-LIFT.k * (b.h - b.hTo) - LIFT.c * b.vh) * h
      b.h += b.vh * h
      b.vRise += (-RISE_SPRING.k * (b.rise - b.riseTo) - RISE_SPRING.c * b.vRise) * h
      b.rise += b.vRise * h
    }
    let moving = false
    if (Math.abs(b.h - b.hTo) < 0.002 && Math.abs(b.vh) < 0.02) {
      b.h = b.hTo
      b.vh = 0
    } else moving = true
    if (Math.abs(b.rise - b.riseTo) < 0.004 && Math.abs(b.vRise) < 0.04) {
      b.rise = b.riseTo
      b.vRise = 0
    } else moving = true
    return moving
  }

  private stepHeld(b: Body, dt: number) {
    const g = b.hold!
    // The pointer's sideways speed, smoothed over a few frames, tilts it
    const a = 1 - Math.exp(-dt / 0.05)
    g.vx += ((g.px - g.lx) / dt - g.vx) * a
    g.lx = g.px
    const tiltTo = this.reduced ? 0 : clamp(g.vx * TILT_PER_SPEED, -MAX_TILT, MAX_TILT)
    b.tilt += (tiltTo - b.tilt) * (1 - Math.exp(-dt / 0.09))
    b.r = b.turn + b.tilt

    // Its middle goes wherever puts the point it's held by under the pointer,
    // stretching rather than leaving the board if it's pulled past an edge
    const s = 1 + LIFT_SCALE * b.h
    const [ox, oy] = rotate(g.gx * s, g.gy * s, b.r)
    let x = g.px - ox
    let y = g.py - oy
    const { W, H, cw, ch } = this.size
    const e = reach(cw, ch, b.r, s)
    const minX = EDGE + e.hx
    const maxX = W - EDGE - e.hx
    const minY = EDGE + e.hy
    const maxY = H - EDGE - e.hy
    if (x < minX) x = minX - stretch(minX - x)
    else if (x > maxX) x = maxX + stretch(x - maxX)
    if (y < minY) y = minY - stretch(minY - y)
    else if (y > maxY) y = maxY + stretch(y - maxY)
    b.x = x
    b.y = y
  }

  private stepFree(i: number, dt: number) {
    const b = this.bodies[i]
    const steps = Math.max(1, Math.ceil(dt / SUBSTEP))
    const h = dt / steps
    const { W, H, cw, ch } = this.size
    let out = 0
    for (let k = 0; k < steps; k++) {
      // Friction
      const speed = Math.hypot(b.vx, b.vy)
      if (speed > 0) {
        const next = Math.max(0, speed - (DRAG * speed + RUB) * h)
        b.vx *= next / speed
        b.vy *= next / speed
      }
      b.x += b.vx * h
      b.y += b.vy * h

      // The turn springs to the one it settles at
      b.vr += (-TURN.k * (b.r - b.turn) - TURN.c * b.vr) * h
      b.r += b.vr * h

      // The board's edges. Hitting one bounces it back, softly, and the
      // edge's grip leaves it lying a little more or less turned; lying past
      // one (let go out there, or the board shrank) slides it back on.
      const e = reach(cw, ch, b.r, 1 + LIFT_SCALE * b.h)
      const left = EDGE - (b.x - e.hx)
      const right = b.x + e.hx - (W - EDGE)
      const top = EDGE - (b.y - e.hy)
      const bottom = b.y + e.hy - (H - EDGE)
      out = Math.max(0, left, right, top, bottom)
      if (left > 0) {
        if (b.vx < 0) this.knock(b, "x", b.vy)
        else b.vx = Math.max(b.vx, left * RETURN)
      } else if (right > 0) {
        if (b.vx > 0) this.knock(b, "x", -b.vy)
        else b.vx = Math.min(b.vx, -right * RETURN)
      }
      if (top > 0) {
        if (b.vy < 0) this.knock(b, "y", -b.vx)
        else b.vy = Math.max(b.vy, top * RETURN)
      } else if (bottom > 0) {
        if (b.vy > 0) this.knock(b, "y", b.vx)
        else b.vy = Math.min(b.vy, -bottom * RETURN)
      }
    }

    if (
      Math.hypot(b.vx, b.vy) < 3 &&
      out < 0.5 &&
      Math.abs(b.r - b.turn) < 0.03 &&
      Math.abs(b.vr) < 0.3 &&
      b.h === b.hTo
    ) {
      b.vx = b.vy = b.vr = 0
      b.r = b.turn
      b.mode = "rest"
      this.cb.onRest?.(i)
    }
  }

  // A card hits an edge: it bounces off at a share of its speed, and the
  // edge's grip on it (its speed along the edge, signed so it turns the way
  // that grip would turn it) changes the turn it settles at a little
  private knock(b: Body, axis: "x" | "y", along: number) {
    if (axis === "x") b.vx = -b.vx * BOUNCE
    else b.vy = -b.vy * BOUNCE
    const kick = clamp(along * GRIP, -1.5, 1.5)
    b.turn = clamp(b.turn + kick, -MAX_TURN, MAX_TURN)
  }

  private stepGlide(i: number, now: number) {
    const b = this.bodies[i]
    const gl = b.glide!
    const p = clamp((now - gl.at) / gl.dur, 0, 1)
    const e = easeOut(p)
    b.x = gl.from.x + (gl.to.x - gl.from.x) * e
    b.y = gl.from.y + (gl.to.y - gl.from.y) * e
    b.r = gl.from.r + (gl.to.r - gl.from.r) * e
    if (p >= 1) {
      Object.assign(b, { x: gl.to.x, y: gl.to.y, r: gl.to.r, turn: gl.to.r, vr: 0 })
      b.mode = "rest"
      b.glide = null
      this.cb.onRest?.(i)
    }
  }

  // ---- writing to the page ---------------------------------------------------------

  // The transform that draws card i where it is (or nudged and grown, for
  // the first frame of its arrival)
  private transform(i: number, { dy = 0, grow = 0 } = {}) {
    const b = this.bodies[i]
    const { cw, ch } = this.size
    const s = (1 + LIFT_SCALE * b.h) * (1 + grow)
    const x = b.x - cw / 2
    const y = b.y - ch / 2 - RISE * b.rise + dy
    return `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${b.r.toFixed(3)}deg) scale(${s.toFixed(4)})`
  }

  private renderAll() {
    for (let i = 0; i < this.n; i++) this.render(i)
  }

  private render(i: number) {
    const b = this.bodies[i]
    const el = this.els[i]
    if (!el) return
    const w = this.written[i]
    const t = this.transform(i)
    if (w.t !== t) el.card.style.transform = w.t = t
    const o = b.shown && !b.away && !b.covered ? "1" : "0"
    if (w.o !== o) el.card.style.opacity = w.o = o
    const z = String(b.z)
    if (w.z !== z) el.card.style.zIndex = w.z = z
    // Out of reach until it has arrived, and while it's open. (Otherwise the
    // board's CSS decides: cards ignore the pointer while drawing.)
    const pe = b.shown && !b.arrival && !b.away ? "" : "none"
    if (w.pe !== pe) el.card.style.pointerEvents = w.pe = pe

    if (el.lift) {
      // The deeper shadow isn't drawn at all while the card lies still, so
      // four big soft shadows aren't kept ready for nothing. While the card
      // is lifted or moving it stays drawn, even at nothing, since switching
      // it on and off costs a repaint each time.
      const lv = b.h > 0.001 || b.mode !== "rest" ? "visible" : "hidden"
      if (w.lv !== lv) el.lift.style.visibility = w.lv = lv
      const lo = clamp(b.h, 0, 1).toFixed(3)
      if (w.lo !== lo) el.lift.style.opacity = w.lo = lo
    }
  }
}
