// The motion behind the stage. The pieces sit side by side on one strip (the
// track) inside the stage's frame, each in a numbered slot, and only the
// strip's transform changes from frame to frame: it's written straight to the
// element's style from one requestAnimationFrame loop, so nothing re-renders in
// React while it moves, and the browser never has to lay out or repaint
// anything, just slide a layer it already has. The loop stops as soon as the
// strip is at rest.
//
// Slots aren't fixed to pieces. Whatever is asked for next is put in the slot
// beside whatever is showing, on the side it should come in from, so going
// from the first piece to the fifth pushes the fifth straight in rather than
// scrolling past the three between. A piece is only ever moved to a new slot
// while it's out of sight, so nothing on screen ever jumps.

// the reference's push: 800ms, ease in and out
const PUSH_MS = 800
const PUSH_EASE = cubicBezier(0.4, 0, 0.2, 1)
// Below this a finger has let go rather than flicked
const EPS = 1e-6

// Any number of moves can be under way at once, each adding its own distance
// to the position, so a new one picked up halfway through another blends in
// without the strip stopping dead first
interface Move {
  t0: number
  ms: number
  delta: number
  // Starting speed in slots a second, for a strip let go of by a finger
  v: number
  kind: "push" | "throw"
}

export interface StageCallbacks {
  // The piece the stage is moving to (or showing) changed, and which way it went
  onTarget: (index: number, dir: 1 | -1) => void
  // The piece came to rest in the frame (null while the strip moves)
  onSettle: (index: number | null) => void
}

// cubic-bezier() as a function of progress, solved the way browsers do
function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const x = (t: number) => ((ax * t + bx) * t + cx) * t
  const y = (t: number) => ((ay * t + by) * t + cy) * t
  const slope = (t: number) => (3 * ax * t + 2 * bx) * t + cx
  return (u: number) => {
    if (u <= 0) return 0
    if (u >= 1) return 1
    let t = u
    for (let i = 0; i < 8; i++) {
      const err = x(t) - u
      if (Math.abs(err) < 1e-6) return y(t)
      const d = slope(t)
      if (Math.abs(d) < 1e-6) break
      t = Math.min(1, Math.max(0, t - err / d))
    }
    // Newton's method stalled on a flat bit: halve the gap instead
    let lo = 0
    let hi = 1
    t = u
    for (let i = 0; i < 40 && Math.abs(x(t) - u) > 1e-6; i++) {
      if (x(t) < u) lo = t
      else hi = t
      t = (lo + hi) / 2
    }
    return y(t)
  }
}

function offsetAt(m: Move, now: number) {
  const u = Math.min(1, Math.max(0, (now - m.t0) / m.ms))
  if (m.kind === "push") return m.delta * PUSH_EASE(u)
  // A throw starts at the finger's speed and eases to a stop in the slot
  // (a cubic Hermite curve: smoothstep plus the carried speed, fading out)
  return m.delta * (3 * u * u - 2 * u * u * u) + m.v * (m.ms / 1000) * u * (1 - u) * (1 - u)
}

const mod = (a: number, n: number) => ((a % n) + n) % n
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

export class StageEngine {
  readonly n: number
  private track: HTMLElement
  private slides: (HTMLElement | null)[]
  private cb: StageCallbacks
  // Where the strip is, in slots: slot s is in the frame when pos = s
  private pos = 0
  private base = 0
  private moves: Move[] = []
  private target = 0
  private slotOf: number[]
  private itemAt = new Map<number, number>()
  private dragging = false
  private dragFrom = 0
  private dragOrigin = 0
  private width = 1
  private reduced = false
  private raf = 0
  private written: { t: string; vis: string; off?: boolean }[]
  private trackWritten = ""
  private reportedTarget = -1
  private reportedSettled: number | null | undefined = undefined

  constructor(track: HTMLElement, slides: (HTMLElement | null)[], cb: StageCallbacks, start = 0) {
    this.n = slides.length
    this.track = track
    this.slides = slides
    this.cb = cb
    this.slotOf = slides.map(() => NaN)
    this.written = slides.map(() => ({ t: "", vis: "" }))
    this.place(start, 0)
    this.reportedTarget = start
    this.reportedSettled = start
    this.render()
  }

  // ---- reading -----------------------------------------------------------

  // The piece being shown, or on its way in
  get current() {
    return this.itemAt.get(this.target) ?? 0
  }

  get moving() {
    return this.dragging || this.moves.length > 0
  }

  // The piece that fills most of the frame right now. Mid-push that's the one
  // on its way out until it's half gone, so a tap opens what it lands on.
  get shown() {
    const pos = this.dragging ? this.base : this.positionAt(performance.now())
    return this.itemAt.get(Math.round(pos)) ?? this.current
  }

  // ---- driving -----------------------------------------------------------

  // The frame's width in pixels, for turning a drag into slots
  setWidth(px: number) {
    if (px > 0) this.width = px
  }

  setReduced(reduced: boolean) {
    this.reduced = reduced
  }

  // Pushes piece `index` into the frame, coming in from the right (dir 1) or
  // the left (dir -1). Asked again while it's on its way, it just carries on.
  show(index: number, dir: 1 | -1) {
    if (this.dragging || this.n < 2) return
    const now = performance.now()
    const pos = this.positionAt(now)
    const at = this.slotOf[index]
    let slot: number
    if (at === this.target || (!Number.isNaN(at) && Math.abs(at - pos) < 1)) {
      // Already on its way, or partly in the frame: head (back) to it
      slot = at
    } else {
      // Next to whatever is in the frame now, on the side it comes in from
      slot = dir > 0 ? Math.ceil(pos - EPS) + 1 : Math.floor(pos + EPS) - 1
      this.place(index, slot)
    }
    if (slot === this.target) return
    const delta = slot - this.target
    this.target = slot
    if (this.reduced) {
      this.jump()
    } else {
      this.moves.push({ t0: now, ms: PUSH_MS, delta, v: 0, kind: "push" })
    }
    this.report(delta > 0 ? 1 : -1)
    this.kick()
  }

  // The next or previous piece in order, going round from the last to the first
  next(dir: 1 | -1) {
    this.show(mod(this.current + dir, this.n), dir)
  }

  // A finger (or mouse, or trackpad) takes hold: the strip stops where it is
  dragStart() {
    if (this.n < 2) return
    const now = performance.now()
    this.pos = this.positionAt(now)
    this.base = this.pos
    this.moves = []
    this.dragging = true
    this.dragFrom = this.pos
    this.dragOrigin = Math.round(this.pos)
    this.kick()
  }

  // Moves the strip by a drag of `px` pixels from where it was taken hold of
  // (to the left is forwards). It gives a little past one piece either way.
  dragBy(px: number) {
    if (!this.dragging) return
    let d = this.dragFrom + px / this.width - this.dragOrigin
    if (Math.abs(d) > 1) d = Math.sign(d) * (1 + (Math.abs(d) - 1) * 0.25)
    this.base = this.dragOrigin + clamp(d, -1.25, 1.25)
    this.kick()
  }

  // Lets go at `v` slots a second: the strip carries on to the next piece if
  // it was thrown or pulled far enough that way, and springs back if not
  release(v: number) {
    if (!this.dragging) return
    this.dragging = false
    const from = this.base
    const projected = from + v * 0.3
    const d = projected - this.dragOrigin
    const to = this.dragOrigin + (d > 0.4 ? 1 : d < -0.4 ? -1 : 0)
    const dir: 1 | -1 = to >= this.target ? 1 : -1
    this.target = to
    const delta = to - from
    if (this.reduced || (Math.abs(delta) < 0.002 && Math.abs(v) < 0.05)) {
      this.jump()
    } else {
      // About as long as the finger's speed would take to get there while
      // slowing down evenly, within limits, and never so short that the curve
      // would overshoot the slot
      const toward = v * Math.sign(delta)
      const seconds = toward > 0.01 ? clamp((2 * Math.abs(delta)) / toward, 0.22, 0.6) : clamp(0.32 + Math.abs(delta) * 0.3, 0.32, 0.6)
      const carry = toward > 0 ? Math.sign(delta) * Math.min(toward, (3 * Math.abs(delta)) / seconds) : v
      this.moves.push({ t0: performance.now(), ms: seconds * 1000, delta, v: carry, kind: "throw" })
    }
    this.report(dir)
    this.kick()
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  // ---- the loop ----------------------------------------------------------

  private kick() {
    if (this.raf) return
    this.raf = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    this.raf = 0
    if (!this.dragging) {
      // Folds finished moves into the base, then adds up the rest
      this.moves = this.moves.filter((m) => {
        if (now - m.t0 < m.ms) return true
        this.base += m.delta
        return false
      })
      this.pos = this.positionAt(now)
      if (!this.moves.length) this.settle()
    } else {
      this.pos = this.base
    }
    this.render()
    this.report()
    if (this.moves.length) this.kick()
  }

  private positionAt(now: number) {
    let p = this.base
    for (const m of this.moves) p += offsetAt(m, now)
    return p
  }

  // Straight to the target with no motion (reduced motion, or nothing to do)
  private jump() {
    this.moves = []
    this.base = this.target
    this.pos = this.target
    this.settle()
  }

  // At rest: forget the slots out of reach, and number them from the one in
  // the frame again, so the strip's offsets never grow without end
  private settle() {
    this.base = this.target
    this.pos = this.target
    const keep = this.target
    for (const [slot, item] of Array.from(this.itemAt)) {
      if (Math.abs(slot - keep) > 1) {
        this.itemAt.delete(slot)
        this.slotOf[item] = NaN
      }
    }
    if (keep !== 0) {
      const moved = Array.from(this.itemAt)
      this.itemAt.clear()
      for (const [slot, item] of moved) {
        this.itemAt.set(slot - keep, item)
        this.slotOf[item] = slot - keep
      }
      this.base = this.pos = this.target = 0
    }
    // After a jump (the index's first row to its fifth, say) the piece beside
    // this one is wherever it came from. Its neighbours in order go back
    // either side, both out of sight, so a swipe either way agrees with the
    // previous and next buttons.
    const at = this.itemAt.get(0)
    if (at !== undefined && this.n > 2) {
      this.place(mod(at + 1, this.n), 1)
      this.place(mod(at - 1, this.n), -1)
    }
  }

  private place(item: number, slot: number) {
    const old = this.slotOf[item]
    if (old === slot) return
    if (!Number.isNaN(old)) this.itemAt.delete(old)
    const evicted = this.itemAt.get(slot)
    if (evicted !== undefined) this.slotOf[evicted] = NaN
    this.itemAt.set(slot, item)
    this.slotOf[item] = slot
  }

  // The slots within one of the frame or the target, which are kept filled:
  // the one or two in the frame, and a neighbour each side, ready to come in
  private reach() {
    const lo = Math.min(Math.floor(this.pos + EPS), this.target) - 1
    const hi = Math.max(Math.ceil(this.pos - EPS), this.target) + 1
    return [lo, hi] as const
  }

  // Empty slots in reach get the piece that comes next in order (or, if that
  // one is needed elsewhere in reach, the next free one after it)
  private fill(lo: number, hi: number) {
    const free = (item: number) => {
      const at = this.slotOf[item]
      return Number.isNaN(at) || at < lo || at > hi
    }
    const fillFrom = (slot: number, beside: number, step: 1 | -1) => {
      const start = this.itemAt.get(beside)
      if (start === undefined) return
      for (let k = 1; k < this.n; k++) {
        const item = mod(start + k * step, this.n)
        if (free(item)) {
          this.place(item, slot)
          return
        }
      }
    }
    for (let s = this.target + 1; s <= hi; s++) if (!this.itemAt.has(s)) fillFrom(s, s - 1, 1)
    for (let s = this.target - 1; s >= lo; s--) if (!this.itemAt.has(s)) fillFrom(s, s + 1, -1)
  }

  private render() {
    const [lo, hi] = this.reach()
    this.fill(lo, hi)
    const t = `translate3d(${(-this.pos * 100).toFixed(3)}%,0,0)`
    if (t !== this.trackWritten) this.track.style.transform = this.trackWritten = t
    for (let i = 0; i < this.n; i++) {
      const el = this.slides[i]
      if (!el) continue
      const s = this.slotOf[i]
      const shown = !Number.isNaN(s) && s >= lo && s <= hi
      const w = this.written[i]
      const vis = shown ? "visible" : "hidden"
      if (w.vis !== vis) el.style.visibility = w.vis = vis
      if (shown) {
        const tr = s === 0 ? "none" : `translate3d(${s * 100}%,0,0)`
        if (w.t !== tr) el.style.transform = w.t = tr
      }
      // Marks a piece with no part in the frame, so the stylesheet can hold it
      // still (its video, fades and loops cost work nobody would see)
      const off = !shown || Math.abs(s - this.pos) > 1 - 1e-3
      if (w.off !== off) {
        w.off = off
        if (off) el.setAttribute("data-off", "")
        else el.removeAttribute("data-off")
      }
    }
  }

  private report(dir?: 1 | -1) {
    const target = this.itemAt.get(this.target)
    if (target !== undefined && target !== this.reportedTarget) {
      const prev = this.reportedTarget
      this.reportedTarget = target
      // Which way it went: forwards unless it came in from the left
      const d = dir ?? (this.moves.length && this.moves[this.moves.length - 1].delta < 0 ? -1 : 1)
      this.cb.onTarget(target, prev === -1 ? 1 : d)
    }
    // A slide stays "settled" through a small drag, so its video doesn't stop
    // and start again under a finger that's only resting on it
    let settled: number | null
    if (!this.moving) settled = target ?? null
    else if (this.dragging && Math.abs(this.pos - this.dragOrigin) < 0.15) settled = this.reportedSettled ?? null
    else settled = null
    if (settled !== this.reportedSettled) {
      this.reportedSettled = settled
      this.cb.onSettle(settled)
    }
  }
}
