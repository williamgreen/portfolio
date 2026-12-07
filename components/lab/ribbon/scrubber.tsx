"use client"

import { memo, useRef, type RefObject } from "react"
import { cn } from "@/lib/utils"
import CardFace, { type CardItem } from "@/components/work/card-face"
import { THUMB_GAP, THUMB_STEP, THUMB_W } from "./styles"

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

// A tiny copy of each card in a row, like a contact sheet, with a playhead
// that follows the strip as it scrolls (CSS moves it, or the strip engine in
// the fallback). Tap a card to go to it, or drag along the row to scrub
// through them all. For the keyboard and assistive tech it's a slider.
const Scrubber = memo(function Scrubber({
  items,
  index,
  playheadRef,
  onPick,
  onScrub,
  onScrubEnd,
}: {
  items: CardItem[]
  index: number
  playheadRef: RefObject<HTMLDivElement | null>
  onPick: (i: number) => void
  // f runs from 0 (the first card) to 1 (the last)
  onScrub: (f: number) => void
  onScrubEnd: () => void
}) {
  const n = items.length
  const rowRef = useRef<HTMLDivElement>(null)
  const press = useRef<{ id: number; x: number; left: number; scrubbing: boolean } | null>(null)

  // Where a pointer is along the row: 0 over the first card, 1 over the last
  const along = (clientX: number, left: number) => (clientX - left - THUMB_W / 2) / Math.max(1, (n - 1) * THUMB_STEP)

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return
    const row = rowRef.current
    if (!row) return
    // Measured once per press, not while scrubbing
    press.current = { id: e.pointerId, x: e.clientX, left: row.getBoundingClientRect().left, scrubbing: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = press.current
    if (!p || p.id !== e.pointerId) return
    if (!p.scrubbing) {
      if (Math.abs(e.clientX - p.x) < 4) return
      p.scrubbing = true
    }
    onScrub(along(e.clientX, p.left))
  }

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = press.current
    if (!p || p.id !== e.pointerId) return
    press.current = null
    if (p.scrubbing) onScrubEnd()
    else onPick(clamp(Math.round(along(e.clientX, p.left) * (n - 1)), 0, n - 1))
  }

  // The browser took the touch for a scroll of the page
  const onPointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = press.current
    if (!p || p.id !== e.pointerId) return
    press.current = null
    if (p.scrubbing) onScrubEnd()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    const to =
      e.key === "ArrowLeft" || e.key === "ArrowDown"
        ? index - 1
        : e.key === "ArrowRight" || e.key === "ArrowUp"
          ? index + 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? n - 1
              : null
    if (to === null) return
    e.preventDefault()
    onPick(clamp(to, 0, n - 1))
  }

  const current = items[index]

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Work"
      aria-orientation="horizontal"
      aria-valuemin={1}
      aria-valuemax={n}
      aria-valuenow={index + 1}
      aria-valuetext={current ? `${current.company}, ${index + 1} of ${n}` : undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onKeyDown={onKeyDown}
      className={cn(
        // A taller strip to aim at than the cards themselves; sideways drags
        // scrub, up and down still scrolls the page
        "-mx-2 cursor-pointer touch-pan-y rounded-lg px-2 py-2.5 outline-none",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      )}
    >
      <div ref={rowRef} className="relative flex" style={{ gap: THUMB_GAP }}>
        {items.map((item, i) => (
          <div
            key={item.slug}
            // The one in the middle of the strip stands a little bigger. Scaled
            // rather than faded, so every card stays the same colour.
            className={cn(
              "transition-transform duration-300 ease-out motion-reduce:transition-none",
              i === index ? "scale-100" : "scale-[0.82]",
            )}
            style={{ width: THUMB_W }}
          >
            <CardFace item={item} playing={false} sizes="44px" className="shadow-[0_0_0_1px_rgb(0_0_0/0.07)]" />
          </div>
        ))}
        {/* Where the strip is: a frame round the card in the middle */}
        <div
          ref={playheadRef}
          aria-hidden="true"
          className="rbn-playhead pointer-events-none absolute -left-[3px] -top-[3px] rounded-[5px] border-[1.5px] border-foreground"
          style={{ width: THUMB_W + 6, height: THUMB_W * 1.25 + 6 }}
        />
      </div>
    </div>
  )
})

export default Scrubber
