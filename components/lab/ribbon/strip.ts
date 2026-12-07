// The ribbon's scroll strip. The strip is an ordinary horizontal scroller with
// scroll snapping, so fingers and trackpads get the browser's own momentum,
// rubber-banding and snapping. This class adds what the browser doesn't do:
//
// - says which card is nearest the middle, and whether the strip is moving,
//   reading scrollLeft once a frame at most and nothing else
// - lets a mouse drag the strip, with a little momentum when it lets go
// - steps a card at a time for a mouse wheel tilted (or shift-scrolled)
//   sideways, which moves too little per notch to reach the next card
// - scrubs the strip from the scrubber under it
// - poses the cards itself from the scroll position in browsers without
//   scroll-driven animations, and everywhere while the cards' faces are
//   sliding on or off (everywhere else, and the rest of the time, CSS does
//   that on the compositor)
//
// Measurements are taken when something changes size (ResizeObserver), never
// while the strip moves.

import { poseAt, poseTransform, type Theme } from "./pose"

export interface StripCallbacks {
  // The card nearest the middle changed
  onCenter: (index: number) => void
  // The strip started moving, or came to rest
  onMoving: (moving: boolean) => void
}

interface Drag {
  id: number
  x: number
  left: number
  active: boolean
  samples: { t: number; x: number }[]
}

interface Settle {
  to: number
  x: number
  v: number
  last: number
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

// The spring that lands the strip on a card after a mouse drag or a scrub:
// critically damped, so it arrives without bouncing past
const K = 190
const C = 2 * Math.sqrt(K)
const SUBSTEP = 1 / 240
// How far a mouse fling carries on: this many seconds at its speed on release
const CARRY = 0.22
// Movement smaller than this (px) isn't the strip moving: snapping can nudge
// it by a fraction of a pixel when it's switched back on
const STILL_PX = 2
// A click this soon (ms) after a drag or a catch is the end of that press,
// not a tap of its own
const CLICK_MS = 400
// Without the scrollend event, the strip is taken to be still once it hasn't
// scrolled for this long (ms)
const IDLE_MS = 150
// A sideways wheel gesture whose first movement is this big (px) comes from a
// mouse wheel, which moves in notches; a trackpad starts with small movements
const NOTCH_PX = 50
// A wheel gesture is over once no wheel event has come for this long (ms)
const WHEEL_GAP_MS = 150
// Turning a wheel steps one card at most this often (ms), so one spin of a
// wheel doesn't run off to the end of the strip
const NOTCH_MS = 200
// What the fallback last wrote to a card, before it has written anything
const UNKNOWN = "?"

// Pixels per millisecond over the last tenth of a second of a drag
function velocity(samples: Drag["samples"], releasedAt: number) {
  const last = samples[samples.length - 1]
  // Held still before letting go: no fling
  if (releasedAt - last.t > 60) return 0
  const first = samples.find((s) => last.t - s.t <= 100) ?? last
  const dt = last.t - first.t
  return dt > 8 ? (last.x - first.x) / dt : 0
}

export class RibbonStrip {
  readonly n: number
  private strip: HTMLElement
  private slots: HTMLElement[]
  private poses: (HTMLElement | null)[]
  private veils: (HTMLElement | null)[]
  private playhead: HTMLElement | null
  // How far the playhead travels from the first card to the last, px
  private travel: number
  private cb: StripCallbacks
  private lefts: number[]
  private step = 1
  private cardW = 0
  private center = -1
  // The card a jump is heading for, until the strip comes to rest
  private target: number | null = null
  private moving = false
  private restX = 0
  private js = false
  private reduced = false
  private theme: Theme = "light"
  // Watches for the site switching between light and dark (the fallback's
  // cards dim by a different amount in each)
  private themeWatch: MutationObserver | null = null
  private raf = 0
  private idle = 0
  private written: { t: string; o: string }[]
  private playheadWritten = ""
  // The empty place at the end of the strip: posed like a card, but not one
  // of them (nothing snaps to it, and it can't come to the middle)
  private end: { slot: HTMLElement; pose: HTMLElement; left: number; written: string } | null = null
  private drag: Drag | null = null
  private scrubbing = false
  private settle: Settle | null = null
  private settleRaf = 0
  // The press that's just ended was a drag, or caught the strip while it was
  // coasting; either way the click it ends with isn't a tap
  private dragged = false
  private caught = false
  // The mouse press stopped a landing in progress, and must land it again if
  // it doesn't turn into a drag
  private held = false
  // A trackpad or a finger took over from a landing: snapping is still off,
  // and once that scroll is over the strip is landed on the nearest card
  private loose = false
  private releasedAt = -Infinity
  // Fingers on the strip
  private fingers = new Set<number>()
  private wheel = { axis: null as "x" | "y" | null, notch: false, timer: 0, steppedAt: -Infinity }
  private ro: ResizeObserver
  private hasScrollEnd: boolean

  constructor(
    strip: HTMLElement,
    slots: HTMLElement[],
    poses: (HTMLElement | null)[],
    veils: (HTMLElement | null)[],
    playhead: HTMLElement | null,
    travel: number,
    cb: StripCallbacks,
  ) {
    this.n = slots.length
    this.strip = strip
    this.slots = slots
    this.poses = poses
    this.veils = veils
    this.playhead = playhead
    this.travel = travel
    this.cb = cb
    this.lefts = slots.map(() => 0)
    this.written = slots.map(() => ({ t: UNKNOWN, o: UNKNOWN }))
    this.hasScrollEnd = "onscrollend" in window

    strip.addEventListener("scroll", this.onScroll, { passive: true })
    if (this.hasScrollEnd) strip.addEventListener("scrollend", this.onScrollEnd)
    // Passive, so the browser never waits for this script before scrolling,
    // the strip or the page (a vertical wheel over the band scrolls the page)
    strip.addEventListener("wheel", this.onWheel, { passive: true })
    strip.addEventListener("touchstart", this.onTouchStart, { passive: true })
    strip.addEventListener("touchend", this.onTouchEnd, { passive: true })
    strip.addEventListener("touchcancel", this.onTouchEnd, { passive: true })

    this.ro = new ResizeObserver(() => this.measure())
    this.ro.observe(strip)
    if (slots[0]) this.ro.observe(slots[0])
    this.measure()
  }

  // ---- reading -----------------------------------------------------------

  get index() {
    return this.center
  }

  // The card the strip is on, or on its way to
  get heading() {
    return this.target ?? this.center
  }

  // Nothing is moving the strip, and it has come to rest on a card
  get still() {
    return !this.moving && !this.settle && !this.drag?.active && !this.scrubbing
  }

  // The card to start on: the first that leaves no more than half a card's
  // room of bare table to the left of the strip. On a phone that's the first
  // card; on a wide screen it's a card or two in, so there are cards either
  // side of the middle rather than half a band of empty table.
  startIndex() {
    const bare = this.strip.clientWidth / 2 - this.cardW / 2
    return clamp(Math.ceil((bare - this.step / 2) / this.step), 0, this.n - 1)
  }

  // True for the click that ends a drag, or the tap that caught the strip
  // while it coasted: neither should open or pick a card. Only for a moment
  // after the press ends, so a click that never came can't swallow a later one.
  consumeClick() {
    const swallow = (this.dragged || this.caught) && performance.now() - this.releasedAt < CLICK_MS
    this.dragged = this.caught = false
    return swallow
  }

  // ---- settings ----------------------------------------------------------

  // Whether this class poses the cards, rather than CSS
  setJs(js: boolean) {
    if (js === this.js) return
    this.js = js
    this.themeWatch?.disconnect()
    this.themeWatch = null
    if (js) {
      const root = document.documentElement
      const read = () => {
        this.theme = root.classList.contains("dark") ? "dark" : "light"
      }
      read()
      this.themeWatch = new MutationObserver(() => {
        read()
        this.rewrite()
      })
      this.themeWatch.observe(root, { attributes: true, attributeFilter: ["class"] })
      // From where the strip came to rest, if it's still: reading scrollLeft
      // would have the browser work out the page's style and layout there and
      // then, in the middle of whatever change called for this, and again
      // once these poses are written
      this.write(this.still ? this.restX : this.strip.scrollLeft)
      return
    }
    for (let i = 0; i < this.n; i++) {
      const pose = this.poses[i]
      const veil = this.veils[i]
      if (pose) pose.style.transform = ""
      if (veil) veil.style.opacity = ""
      this.written[i] = { t: UNKNOWN, o: UNKNOWN }
    }
    if (this.end) {
      this.end.pose.style.transform = ""
      this.end.written = UNKNOWN
    }
    if (this.playhead) this.playhead.style.transform = this.playheadWritten = ""
  }

  // The empty place at the end of the strip, to be posed along with the cards
  setEnd(slot: HTMLElement | null, pose: HTMLElement | null) {
    this.end = slot && pose ? { slot, pose, left: 0, written: UNKNOWN } : null
    this.measure()
  }

  setReduced(reduced: boolean) {
    this.reduced = reduced
    this.rewrite()
  }

  // Poses every card again from scratch, after a setting changed
  private rewrite() {
    if (!this.js) return
    this.written.forEach((w) => (w.t = w.o = UNKNOWN))
    if (this.end) this.end.written = UNKNOWN
    this.write(this.strip.scrollLeft)
  }

  // ---- moving the strip --------------------------------------------------

  // Puts card i in the middle straight away, without it counting as a move:
  // where the strip starts
  jump(i: number) {
    const x = this.lefts[clamp(i, 0, this.n - 1)]
    this.restX = x
    this.strip.scrollLeft = x
    this.update()
  }

  // Brings card i to the middle
  go(i: number) {
    // A mouse drag or a scrub has hold of the strip
    if (this.drag?.active || this.scrubbing) return
    const to = clamp(i, 0, this.n - 1)
    // On its way there already
    if (to === this.target && this.moving) return
    this.target = to
    // While snapping is off (the strip is landing, or a trackpad or a finger
    // took over from a landing), the spring carries the strip on to the card
    // from where it is, at the speed it's going. Snapping only ever comes back
    // on at a card: anywhere else, the browser jumps the strip to the nearest
    // card in a single frame.
    if (this.settle || this.loose) {
      this.settleTo(to, this.settle?.v ?? 0)
      return
    }
    const left = this.lefts[to]
    if (Math.abs(this.strip.scrollLeft - left) < 1) {
      // There already: stop anything taking it elsewhere, and it's at rest
      // (no scroll, so no scrollend to say so)
      this.strip.scrollTo({ left, behavior: "instant" })
      this.rest(left)
      return
    }
    this.strip.scrollTo({ left, behavior: this.reduced ? "auto" : "smooth" })
  }

  // One card on or back. Counted from where the strip is heading, so pressing
  // an arrow twice quickly moves two cards, not one.
  next(delta: number) {
    this.go(this.heading + delta)
  }

  // Scrubbing: f runs from 0 (the first card in the middle) to 1 (the last)
  scrubTo(f: number) {
    this.stopSettle()
    this.loose = false
    this.target = null
    if (!this.scrubbing) {
      this.scrubbing = true
      this.snapOff()
      this.setMoving(true)
    }
    this.strip.scrollLeft = this.lefts[0] + clamp(f, 0, 1) * (this.lefts[this.n - 1] - this.lefts[0])
  }

  scrubEnd() {
    if (!this.scrubbing) return
    this.scrubbing = false
    this.settleTo(this.indexAt(this.strip.scrollLeft), 0)
  }

  // ---- presses on the strip ----------------------------------------------
  // Fingers and pens are left to the browser, which scrolls the strip
  // natively (and lets a vertical swipe scroll the page); a mouse drags it by
  // its cards. A mouse or a pen on the bare table between and around them is
  // drawing (see index.tsx), so that press is no business of the strip's:
  // `grips` is false, and it neither catches nor drags the strip.

  pointerDown(e: PointerEvent, grips = true) {
    // A press while the strip coasts (thrown, flung, or landing on the
    // spring) catches it, as it would any scroller: the browser stops a fling
    // under a finger, and a mouse stops the spring below. A smooth scroll on
    // its way to a card doesn't count: a tap then still goes where it's aimed.
    this.caught = grips && (this.settle !== null || (this.moving && this.target === null))
    this.dragged = false
    this.held = false
    if (!grips || e.pointerType !== "mouse" || e.button !== 0) return
    if (this.settle) {
      this.held = true
      this.stopSettle()
      // So the release comes back here wherever it happens, to land the
      // strip again
      this.strip.setPointerCapture(e.pointerId)
    }
    const left = this.strip.scrollLeft
    this.drag = { id: e.pointerId, x: e.clientX, left, active: false, samples: [{ t: e.timeStamp, x: left }] }
  }

  pointerMove(e: PointerEvent) {
    const g = this.drag
    if (!g || g.id !== e.pointerId) return
    const dx = e.clientX - g.x
    if (!g.active) {
      if (Math.abs(dx) < 5) return
      g.active = true
      // The drag takes over from anything else moving the strip
      this.stopSettle()
      this.target = null
      this.loose = false
      this.strip.setPointerCapture(e.pointerId)
      this.snapOff()
      this.strip.dataset.dragging = ""
      this.setMoving(true)
    }
    const left = clamp(g.left - dx, this.lefts[0], this.lefts[this.n - 1])
    this.strip.scrollLeft = left
    g.samples.push({ t: e.timeStamp, x: left })
    if (g.samples.length > 12) g.samples.shift()
  }

  pointerUp(e: PointerEvent, cancelled: boolean) {
    this.releasedAt = performance.now()
    const g = this.drag
    if (!g || g.id !== e.pointerId) return
    this.drag = null
    if (!g.active) {
      // A click that stopped a landing, without dragging: it lands again, on
      // the card nearest where it was caught (snapping is still off)
      if (this.held) this.settleTo(this.indexAt(this.strip.scrollLeft), 0)
      this.held = false
      return
    }
    this.dragged = !cancelled
    delete this.strip.dataset.dragging
    if (this.strip.hasPointerCapture(e.pointerId)) this.strip.releasePointerCapture(e.pointerId)
    const v = cancelled || this.reduced ? 0 : velocity(g.samples, e.timeStamp)
    const x = g.samples[g.samples.length - 1].x
    this.settleTo(this.indexAt(x + v * CARRY * 1000), v * 1000)
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    cancelAnimationFrame(this.settleRaf)
    window.clearTimeout(this.idle)
    window.clearTimeout(this.wheel.timer)
    this.ro.disconnect()
    this.themeWatch?.disconnect()
    this.strip.removeEventListener("scroll", this.onScroll)
    this.strip.removeEventListener("scrollend", this.onScrollEnd)
    this.strip.removeEventListener("wheel", this.onWheel)
    this.strip.removeEventListener("touchstart", this.onTouchStart)
    this.strip.removeEventListener("touchend", this.onTouchEnd)
    this.strip.removeEventListener("touchcancel", this.onTouchEnd)
    this.snapOn()
  }

  // ---- inside ------------------------------------------------------------

  private measure() {
    const half = this.strip.clientWidth / 2
    this.lefts = this.slots.map((el) => el.offsetLeft + el.offsetWidth / 2 - half)
    this.step = Math.max(1, this.n > 1 ? this.lefts[1] - this.lefts[0] : 1)
    this.cardW = this.slots[0]?.offsetWidth ?? 0
    // (On a phone the empty place isn't shown at all, and isn't posed)
    const end = this.end
    if (end) end.left = end.slot.offsetWidth ? end.slot.offsetLeft + end.slot.offsetWidth / 2 - half : NaN
    // A resize moves the strip as the browser keeps the card in the middle;
    // that's not the visitor moving it
    if (this.still) this.restX = this.strip.scrollLeft
    this.update()
  }

  private indexAt(x: number) {
    return clamp(Math.round((x - this.lefts[0]) / this.step), 0, this.n - 1)
  }

  // Once a frame while the strip scrolls
  private update = () => {
    this.raf = 0
    const x = this.strip.scrollLeft
    if (!this.moving && Math.abs(x - this.restX) > STILL_PX) this.setMoving(true)
    const c = this.indexAt(x)
    if (c !== this.center) {
      this.center = c
      this.cb.onCenter(c)
    }
    if (this.js) this.write(x)
  }

  private onScroll = () => {
    if (!this.raf) this.raf = requestAnimationFrame(this.update)
    if (!this.hasScrollEnd || this.loose) this.armIdle()
  }

  // The strip has stopped once it hasn't scrolled for a moment. Used where
  // there's no scrollend event, and while the strip is loose, which may not
  // scroll at all (a finger that rests on it and lifts again).
  private armIdle() {
    window.clearTimeout(this.idle)
    this.idle = window.setTimeout(this.onScrollEnd, IDLE_MS)
  }

  private onScrollEnd = () => {
    // A drag, a scrub or a landing says for itself when it's done
    if (this.drag?.active || this.scrubbing || this.settle) return
    // A finger resting on the strip mid-swipe is still moving it: a pause in
    // the scrolling isn't the end of it (scrollend itself waits for the
    // finger to lift)
    if ((!this.hasScrollEnd || this.loose) && this.fingers.size) return
    if (this.loose) this.settleTo(this.indexAt(this.strip.scrollLeft), 0)
    else this.rest(this.strip.scrollLeft)
  }

  private onTouchStart = (e: TouchEvent) => {
    // Every finger on the screen is new: any we lost track of are gone
    if (e.touches.length === e.changedTouches.length) this.fingers.clear()
    for (const t of Array.from(e.changedTouches)) this.fingers.add(t.identifier)
    this.interrupt()
  }

  private onTouchEnd = (e: TouchEvent) => {
    for (const t of Array.from(e.changedTouches)) this.fingers.delete(t.identifier)
    // The last finger has gone: the strip is still once no fling follows
    if (!this.fingers.size && (this.loose || (!this.hasScrollEnd && this.moving))) this.armIdle()
  }

  // Trackpads scroll the strip natively, snapping and all. A mouse wheel
  // tilted sideways (or turned with shift held) moves it a notch at a
  // time, a fraction of a card, which snapping would only pull back to
  // the card it came from; so each notch steps a whole card instead. The
  // step is a smooth scroll to the next card, which takes over from the
  // notch's own little scroll, in the same direction. Up and down is left
  // alone, so the page scrolls. Each gesture is one or the other, decided by
  // its first movement.
  private onWheel = (e: WheelEvent) => {
    if (this.drag?.active || this.scrubbing) return
    const w = this.wheel
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.strip.clientWidth : 1
    let dx = e.deltaX * unit
    let dy = e.deltaY * unit
    // Shift turns a wheel sideways. Some browsers pass the event on as it
    // came, up and down with shift held, and scroll sideways themselves.
    if (e.shiftKey && dx === 0) {
      dx = dy
      dy = 0
    }
    // In lines or pages, or a big movement in pixels: a notch of a wheel
    const notch = e.deltaMode !== 0 || Math.abs(dx) >= NOTCH_PX
    if (!w.axis) {
      w.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y"
      w.notch = w.axis === "x" && notch
    }
    window.clearTimeout(w.timer)
    w.timer = window.setTimeout(() => (w.axis = null), WHEEL_GAP_MS)
    if (w.axis === "y") return
    if (!w.notch) {
      this.interrupt()
      return
    }
    // Only a notch steps: smaller movements in the same gesture are the tail
    // of something else
    if (!notch || e.timeStamp - w.steppedAt < NOTCH_MS) return
    w.steppedAt = e.timeStamp
    this.next(Math.sign(dx))
  }

  private rest(x: number) {
    this.restX = x
    this.target = null
    this.setMoving(false)
  }

  private setMoving(moving: boolean) {
    if (moving === this.moving) return
    this.moving = moving
    this.cb.onMoving(moving)
  }

  private snapOff() {
    this.strip.style.scrollSnapType = "none"
  }

  private snapOn() {
    this.strip.style.scrollSnapType = ""
  }

  // Lands on card i with a spring, starting at the speed the strip was going
  private settleTo(i: number, v0: number) {
    this.loose = false
    const to = this.lefts[clamp(i, 0, this.n - 1)]
    const x = this.strip.scrollLeft
    if (this.reduced || (Math.abs(to - x) < 0.5 && Math.abs(v0) < 20)) {
      this.strip.scrollLeft = to
      this.endSettle(to)
      return
    }
    this.snapOff()
    this.settle = { to, x, v: v0, last: performance.now() }
    cancelAnimationFrame(this.settleRaf)
    this.settleRaf = requestAnimationFrame(this.settleTick)
  }

  private settleTick = (now: number) => {
    const s = this.settle
    if (!s) return
    const dt = Math.min(0.05, Math.max(0, (now - s.last) / 1000))
    s.last = now
    const steps = Math.max(1, Math.ceil(dt / SUBSTEP))
    const h = dt / steps
    for (let k = 0; k < steps; k++) {
      s.v += (-K * (s.x - s.to) - C * s.v) * h
      s.x += s.v * h
    }
    const done = Math.abs(s.x - s.to) < 0.5 && Math.abs(s.v) < 20
    this.strip.scrollLeft = done ? s.to : s.x
    if (done) this.endSettle(s.to)
    else this.settleRaf = requestAnimationFrame(this.settleTick)
  }

  private endSettle(x: number) {
    this.settle = null
    cancelAnimationFrame(this.settleRaf)
    this.settleRaf = 0
    this.snapOn()
    this.rest(x)
  }

  private stopSettle() {
    if (!this.settle) return
    this.settle = null
    cancelAnimationFrame(this.settleRaf)
    this.settleRaf = 0
  }

  // A trackpad or a finger takes over from a landing in progress. Snapping
  // stays off until that scroll is over and the strip has been landed on a
  // card (see onScrollEnd): switched back on now, between cards, the browser
  // would jump the strip to the nearest card in a single frame.
  private interrupt() {
    if (!this.settle) return
    this.stopSettle()
    this.loose = true
    this.armIdle()
  }

  // The fallback: every card's pose and veil, and the playhead, from the
  // scroll position. Only transform and opacity, and only when they change.
  private write(x: number) {
    for (let i = 0; i < this.n; i++) {
      const { pose, veil } = poseAt((this.lefts[i] - x) / this.step, this.theme, this.reduced)
      const t = this.reduced ? "" : poseTransform(pose)
      const o = veil.toFixed(3)
      const w = this.written[i]
      const poseEl = this.poses[i]
      const veilEl = this.veils[i]
      if (poseEl && w.t !== t) poseEl.style.transform = w.t = t
      if (veilEl && w.o !== o) veilEl.style.opacity = w.o = o
    }
    const end = this.end
    if (end && !Number.isNaN(end.left)) {
      const t = this.reduced ? "" : poseTransform(poseAt((end.left - x) / this.step, this.theme).pose)
      if (end.written !== t) end.pose.style.transform = end.written = t
    }
    if (this.playhead) {
      const span = this.lefts[this.n - 1] - this.lefts[0]
      const f = span > 0 ? clamp((x - this.lefts[0]) / span, 0, 1) : 0
      const t = `translate3d(${(f * this.travel).toFixed(2)}px,0,0)`
      if (t !== this.playheadWritten) this.playhead.style.transform = this.playheadWritten = t
    }
  }
}
