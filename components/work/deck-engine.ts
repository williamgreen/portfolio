// The physics behind the work deck. Springs are stepped in
// requestAnimationFrame and written straight to each card's style, so nothing
// re-renders in React while cards move, and only transform and opacity change,
// so the browser never has to lay out or repaint a card: it just moves the
// layers it already has. The loop stops as soon as everything is at rest.

export type DeckLayout = "fan" | "pile" | "tidy"

interface Spring {
  x: number
  v: number
  to: number
}

// Stiffness and damping. The fan is close to critically damped so it settles
// fast without wobbling; dealing has a touch of bounce.
const FAN = { k: 230, c: 29 }
const MIX = { k: 170, c: 21 }
const LIFT = { k: 420, c: 36 }
const TILT = { k: 260, c: 24 }

const STEP_DEG = 7 // how far round the arc each card sits from the next
const SUBSTEP = 1 / 240
// The fan spring's natural frequency (rad/s): released towards a card no
// faster than this times the distance left, the deck settles there without
// flying past it first
const FAN_W = Math.sqrt(FAN.k)
// On a phone one swipe moves the deck this many cards at most, unless the
// finger itself carried it further
const PHONE_SWIPE_CARDS = 2

function spring(x = 0): Spring {
  return { x, v: 0, to: x }
}

function step(s: Spring, k: number, c: number, dt: number) {
  s.v += (-k * (s.x - s.to) - c * s.v) * dt
  s.x += s.v * dt
}

function resting(s: Spring, eps = 0.001) {
  return Math.abs(s.x - s.to) < eps && Math.abs(s.v) < eps * 8
}

function snap(s: Spring) {
  s.x = s.to
  s.v = 0
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const mod = (a: number, n: number) => ((a % n) + n) % n
// Signed distance from the front, wrapped so the deck goes round forever
const wrap = (d: number, n: number) => mod(d + n / 2, n) - n / 2

// Small fixed per-card offsets, so a pile looks dropped rather than stacked
function jitter(i: number, salt: number) {
  const s = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453
  return (s - Math.floor(s)) * 2 - 1
}

export interface DeckMetrics {
  cardW: number
  cardH: number
  tableW: number
  tableH: number
  // Where the cards' centres sit, from the top of the table
  centerY: number
}

export interface DeckCallbacks {
  // The card nearest the front changed
  onFocus: (index: number) => void
  // The card at the front came to rest (null while the deck moves)
  onSettle: (index: number | null) => void
}

export class DeckEngine {
  readonly n: number
  private els: (HTMLElement | null)[]
  private cb: DeckCallbacks
  private pos = spring(0)
  private mix: Spring[]
  private mixAt: number[]
  private lift: Spring[]
  private tiltX = spring(0)
  private tiltY = spring(0)
  private layout: DeckLayout = "pile"
  private dragging = false
  private m: DeckMetrics = { cardW: 280, cardH: 350, tableW: 800, tableH: 600, centerY: 300 }
  private raf = 0
  private last = 0
  private focus = -1
  private settled: number | null | undefined = undefined
  private reduced = false
  private written: { t: string; o: string; z: string; vis: string }[]

  constructor(els: (HTMLElement | null)[], cb: DeckCallbacks, layout: DeckLayout) {
    this.n = els.length
    this.els = els
    this.cb = cb
    this.layout = layout
    const start = layout === "fan" ? 0 : 1
    this.mix = els.map(() => spring(start))
    this.mixAt = els.map(() => 0)
    this.lift = els.map(() => spring(0))
    this.written = els.map(() => ({ t: "", o: "", z: "", vis: "" }))
  }

  // ---- reading -----------------------------------------------------------

  get position() {
    return this.pos.x
  }

  // Where the deck is heading (or is): the front card's unwrapped position
  get target() {
    return this.pos.to
  }

  // The card at the front, or that the deck is on its way to
  get front() {
    return mod(Math.round(this.pos.to), this.n)
  }

  // How far a drag has to go to move the deck on by one card
  get stepPx() {
    return this.spacing()
  }

  // Nothing is moving and nobody is holding the deck
  get resting() {
    return this.raf === 0 && !this.dragging
  }

  // The position that brings card i to the front by the shortest way round
  positionOf(i: number) {
    return Math.round(this.pos.to + wrap(i - this.pos.to, this.n))
  }

  // ---- driving -----------------------------------------------------------

  setMetrics(m: DeckMetrics) {
    this.m = m
    this.render()
  }

  setReduced(reduced: boolean) {
    this.reduced = reduced
  }

  goTo(target: number, velocity = this.pos.v) {
    this.pos.to = target
    this.pos.v = velocity
    if (this.reduced) snap(this.pos)
    this.kick()
  }

  next(delta: number) {
    this.goTo(Math.round(this.pos.to) + delta)
  }

  dragStart() {
    this.dragging = true
    this.pos.v = 0
    this.kick()
  }

  dragTo(p: number) {
    this.pos.x = p
    this.pos.to = p
    this.kick()
  }

  // Lets go with the finger's speed (cards per second): the deck carries on
  // the way it was thrown and comes to rest on the card nearest where that
  // momentum would take it, looking a tenth of a second ahead. A throw adds a
  // card or two at most: on a phone a card is only a hundred-odd pixels of
  // travel, so an ordinary flick would otherwise skip most of the deck.
  //
  // On a phone, one swipe (started with the deck at `from`) moves it two
  // cards at most: a thumb's flick covers two or three cards' worth of
  // travel on its own, before any throw. The cap never takes the deck back
  // past where the finger left it, though, so a long slow drag still lands
  // where it was let go.
  release(velocity: number, from?: number) {
    this.dragging = false
    let v = clamp(velocity, -40, 40)
    const phone = this.m.tableW < 640
    const reach = phone ? 1.5 : 2.5
    let to = Math.round(this.pos.x + clamp(v * 0.1, -reach, reach))
    if (phone && from !== undefined) {
      const start = Math.round(from)
      const left = Math.round(this.pos.x)
      const capped = clamp(to, Math.min(start - PHONE_SWIPE_CARDS, left), Math.max(start + PHONE_SWIPE_CARDS, left))
      if (capped !== to) {
        to = capped
        // It eases into the card it's capped at, rather than flying on past
        // it and springing back
        const room = to - this.pos.x
        v = clamp(v, Math.min(0, room * FAN_W), Math.max(0, room * FAN_W))
      }
    }
    this.goTo(to, v)
  }

  setLayout(layout: DeckLayout, { stagger = false } = {}) {
    this.layout = layout
    const to = layout === "fan" ? 0 : 1
    const now = performance.now()
    // Deal from the front card outwards; gather from the outside in
    const order = this.els
      .map((_, i) => i)
      .sort((a, b) => Math.abs(wrap(a - this.pos.x, this.n)) - Math.abs(wrap(b - this.pos.x, this.n)))
    if (layout !== "fan") order.reverse()
    order.forEach((i, rank) => {
      this.mix[i].to = to
      this.mixAt[i] = now + (stagger ? rank * 55 : 0)
      if (this.reduced) snap(this.mix[i])
    })
    this.settled = undefined
    this.kick()
  }

  setHover(index: number | null) {
    this.lift.forEach((s, i) => {
      s.to = i === index ? 1 : 0
      if (this.reduced) snap(s)
    })
    this.kick()
  }

  // The front card leans towards the pointer: nx, ny from -0.5 to 0.5
  setTilt(nx: number, ny: number) {
    if (this.reduced) return
    this.tiltX.to = -ny * 9
    this.tiltY.to = nx * 11
    this.kick()
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
  }

  // ---- the loop ----------------------------------------------------------

  kick() {
    if (this.raf) return
    this.last = performance.now()
    this.raf = requestAnimationFrame(this.tick)
  }

  private tick = (now: number) => {
    this.raf = 0
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000))
    this.last = now
    const steps = Math.max(1, Math.ceil(dt / SUBSTEP))
    const h = dt / steps
    for (let s = 0; s < steps; s++) {
      if (!this.dragging) step(this.pos, FAN.k, FAN.c, h)
      for (let i = 0; i < this.n; i++) {
        if (now >= this.mixAt[i]) step(this.mix[i], MIX.k, MIX.c, h)
        step(this.lift[i], LIFT.k, LIFT.c, h)
      }
      step(this.tiltX, TILT.k, TILT.c, h)
      step(this.tiltY, TILT.k, TILT.c, h)
    }

    const posAtRest = !this.dragging && resting(this.pos, 0.0015)
    if (posAtRest) snap(this.pos)
    let busy = !posAtRest
    for (let i = 0; i < this.n; i++) {
      if (now < this.mixAt[i] || !resting(this.mix[i])) busy = true
      else snap(this.mix[i])
      if (!resting(this.lift[i])) busy = true
      else snap(this.lift[i])
    }
    for (const t of [this.tiltX, this.tiltY]) {
      if (!resting(t, 0.01)) busy = true
      else snap(t)
    }

    this.render()
    this.report(posAtRest)
    if (busy) this.kick()
  }

  private report(posAtRest: boolean) {
    const front = mod(Math.round(this.pos.x), this.n)
    if (front !== this.focus) {
      this.focus = front
      this.cb.onFocus(front)
    }
    const settled = posAtRest && this.layout === "fan" ? front : null
    if (settled !== this.settled) {
      this.settled = settled
      this.cb.onSettle(settled)
    }
  }

  // ---- poses -------------------------------------------------------------

  private spacing() {
    return this.m.cardW * (this.m.tableW < 640 ? 0.5 : 0.62)
  }

  private render() {
    const { cardW, cardH, tableW, tableH, centerY } = this.m
    const rad = (STEP_DEG * Math.PI) / 180
    const radius = this.spacing() / Math.sin(rad)
    // Cards fade out just before the point where they wrap round to the
    // other end, and never further out than four and a half cards
    const fadeEnd = Math.min(this.n / 2 - 0.05, 4.5)
    const fadeStart = fadeEnd - 0.4

    // The tidy pile sits bottom right, out of the way of drawing: in the
    // corner on a phone, at the edge of the page's column on a wide screen
    const tidyScale = clamp(96 / cardW, 0.26, 0.36)
    const tidyX = Math.min(tableW / 2, 380) - 24 - (cardW * tidyScale) / 2
    const tidyY = tableH - 24 - (cardH * tidyScale) / 2 - centerY

    for (let i = 0; i < this.n; i++) {
      const el = this.els[i]
      if (!el) continue
      const d = wrap(i - this.pos.x, this.n)
      const ad = Math.abs(d)
      const a = d * rad

      // The fan: cards round an arc, like a hand of cards
      const lift = this.lift[i].x
      let x = radius * Math.sin(a)
      let y = radius * (1 - Math.cos(a)) - lift * 14
      let r = d * STEP_DEG
      let s = 1 - 0.035 * Math.min(ad, 4) + lift * 0.02
      let o = clamp((fadeEnd - ad) / (fadeEnd - fadeStart), 0, 1)

      const k = this.mix[i].x
      if (k !== 0) {
        // A pile: in the middle to deal from, or tidied into the corner
        const tidy = this.layout === "tidy"
        const px = (tidy ? tidyX : 0) + jitter(i, 1) * (tidy ? 3 : 5)
        const py = (tidy ? tidyY : 0) + jitter(i, 2) * (tidy ? 3 : 4)
        const pr = jitter(i, 3) * (tidy ? 9 : 4)
        const ps = tidy ? tidyScale : 0.97
        x += (px - x) * k
        y += (py - y) * k
        r += (pr - r) * k
        s += (ps - s) * k
        o = clamp(o + (1 - o) * Math.min(1, k), 0, 1)
      }

      // Only the front card tilts towards the pointer
      const front = ad < 0.5
      const tx = front ? this.tiltX.x : 0
      const ty = front ? this.tiltY.x : 0

      const t = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) perspective(1000px) rotateX(${tx.toFixed(2)}deg) rotateY(${ty.toFixed(2)}deg) rotate(${r.toFixed(3)}deg) scale(${s.toFixed(4)})`
      const op = o.toFixed(3)
      // The card nearest the front is on top; steps of half a card are
      // enough, and fewer changes mean less re-stacking
      const z = String(100 - Math.round(ad * 2))
      const vis = o <= 0.001 ? "hidden" : "visible"

      const w = this.written[i]
      if (w.t !== t) el.style.transform = w.t = t
      if (w.o !== op) el.style.opacity = w.o = op
      if (w.z !== z) el.style.zIndex = w.z = z
      if (w.vis !== vis) el.style.visibility = w.vis = vis
    }
  }
}
