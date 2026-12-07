"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { ArrowLeft, ArrowRight, X } from "lucide-react"
import { cn } from "@/lib/utils"
import CardFace, { type CardItem } from "./card-face"
import { CardActionLink, kindLabel } from "./card-action"
import { dotGrid, usePrefersReducedMotion } from "./table"

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)"
// How long the sheet takes to come up
const OPEN_MS = 500
// How long a slide takes to arrive before its content starts playing: once
// the sheet is up and the slide has come to rest, so a video doesn't start up
// while things are still moving
const SETTLE_MS = 650

// Runs something once the browser has nothing more pressing to do (Safari has
// no idle callbacks, so there it's after a short wait)
function whenIdle(fn: () => void) {
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(fn, { timeout: 400 })
  else setTimeout(fn, 100)
}

// Takes the page behind the sheet out of reach: inert, for Tab and for screen
// readers, and no longer scrolling under it. Returns how to put it back.
function lockPage(sheet: HTMLElement) {
  const html = document.documentElement
  const body = document.body
  // Where the scrollbar takes up room (as it does on Windows), its gutter is
  // kept as the page stops scrolling, so nothing behind the sheet shifts
  // sideways when it goes, or again when it comes back. (Measured before
  // anything changes: measured after, it would make the browser restyle the
  // whole page there and then, rather than in its next frame.)
  const keepGutter = window.innerWidth > html.clientWidth
  const behind = Array.from(body.children).filter(
    (el): el is HTMLElement => el instanceof HTMLElement && !el.contains(sheet) && !el.inert,
  )
  behind.forEach((el) => (el.inert = true))
  const prevGutter = html.style.getPropertyValue("scrollbar-gutter")
  const prevOverflow = body.style.overflow
  if (keepGutter) html.style.setProperty("scrollbar-gutter", "stable")
  body.style.overflow = "hidden"
  return () => {
    behind.forEach((el) => (el.inert = false))
    body.style.overflow = prevOverflow
    if (keepGutter) html.style.setProperty("scrollbar-gutter", prevGutter)
  }
}

// The sheet that opens from the deck: one card at a time, bigger, with what it
// is and where it leads. Swipe, use the arrows or the dots to flick through.
export default function WorkViewer({
  items,
  startIndex,
  onClose,
}: {
  items: CardItem[]
  startIndex: number
  // Called once the sheet has gone, with the card it was last showing
  onClose: (index: number) => void
}) {
  const [index, setIndex] = useState(startIndex)
  const [shown, setShown] = useState(false)
  // Whether the pieces either side of the current one are there, ready to
  // slide in. Only once the sheet is up, or someone starts to swipe: the tap
  // that opens the sheet should only have to draw the sheet and one piece.
  const [neighbours, setNeighbours] = useState(false)
  const [dragX, setDragX] = useState<number | null>(null)
  const pointer = useRef<{ id: number; x: number; y: number; t: number; axis: "x" | "y" | null } | null>(null)
  const swiped = useRef(false)
  // When the sheet started to open, and whether a press began on the
  // backdrop: a click on the backdrop closes the sheet only if both are true,
  // so the second click of a double-click on a card doesn't shut what the
  // first one opened
  const openedAt = useRef(0)
  const pressedBackdrop = useRef(false)
  const closing = useRef(false)
  // Puts the page behind back, once it has been locked
  const unlock = useRef<(() => void) | null>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const indexRef = useRef(index)
  indexRef.current = index
  const reducedMotion = usePrefersReducedMotion()

  const unlockPage = useCallback(() => {
    unlock.current?.()
    unlock.current = null
  }, [])

  // The page behind comes back once the sheet has gone, as it unmounts:
  // undoing inert restyles the whole page, which would hold up the frame
  // that starts the sheet's slide down
  const close = useCallback(() => {
    if (closing.current) return
    closing.current = true
    setShown(false)
    window.setTimeout(() => onClose(indexRef.current), reducedMotion ? 0 : 420)
  }, [onClose, reducedMotion])

  const go = useCallback(
    (to: number) => {
      setNeighbours(true)
      setIndex(Math.max(0, Math.min(items.length - 1, to)))
    },
    [items.length],
  )

  // The sheet is up: only now is the page behind it locked (making it inert
  // restyles all of it, which would hold up the sheet's first frame; the
  // backdrop already stops any clicks getting through). The pieces either
  // side are added after that, once the browser has a moment, so the two
  // don't land in the same frame.
  const arrived = useCallback(() => {
    const sheet = sheetRef.current
    if (closing.current || unlock.current || !sheet) return
    unlock.current = lockPage(sheet)
    whenIdle(() => setNeighbours(true))
  }, [])

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    // Two frames before it starts to move, so the browser has drawn the sheet
    // by then rather than drawing it in the first frames of the animation.
    // Focus moves into it then too: moved now, it would make the browser lay
    // the sheet out in the middle of the tap that opened it.
    openedAt.current = performance.now()
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        setShown(true)
        sheetRef.current?.focus({ preventScroll: true })
      })
    })
    return () => {
      cancelAnimationFrame(raf)
      unlockPage()
      opener?.focus({ preventScroll: true })
    }
  }, [unlockPage])

  // In case the sheet's slide up never reports that it ended (there isn't
  // one with reduced motion, or in a tab that's in the background)
  useEffect(() => {
    if (!shown) return
    const t = window.setTimeout(arrived, reducedMotion ? 0 : OPEN_MS + 100)
    return () => window.clearTimeout(t)
  }, [shown, reducedMotion, arrived])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
      if (e.key === "ArrowRight") go(index + 1)
      if (e.key === "ArrowLeft") go(index - 1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [close, go, index])

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return
    // A swipe straight away, before the sheet is fully up, needs the pieces
    // it will bring in
    setNeighbours(true)
    swiped.current = false
    pointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), axis: null }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const p = pointer.current
    if (!p || p.id !== e.pointerId) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    if (!p.axis && Math.hypot(dx, dy) > 8) {
      p.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y"
      if (p.axis === "x") (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    }
    if (p.axis !== "x") return
    // Rubber-bands past the first and last slide
    const atEdge = (index === 0 && dx > 0) || (index === items.length - 1 && dx < 0)
    setDragX(atEdge ? dx * 0.3 : dx)
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const p = pointer.current
    pointer.current = null
    if (!p || p.id !== e.pointerId || p.axis !== "x") return
    swiped.current = true
    const dx = e.clientX - p.x
    const width = trackRef.current?.offsetWidth ?? 1
    const velocity = Math.abs(dx) / Math.max(1, performance.now() - p.t)
    setDragX(null)
    if (Math.abs(dx) > width * 0.2 || velocity > 0.5) go(index - Math.sign(dx))
  }
  // A swipe that ends on a link shouldn't also follow it. Clicks from the
  // keyboard (no detail) always go through.
  const onClickCapture = (e: React.MouseEvent) => {
    if (swiped.current && e.detail !== 0) {
      swiped.current = false
      e.preventDefault()
      e.stopPropagation()
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Work">
      <div
        onPointerDown={() => (pressedBackdrop.current = true)}
        onClick={() => {
          if (pressedBackdrop.current && performance.now() - openedAt.current > 500) close()
          pressedBackdrop.current = false
        }}
        className={cn(
          "absolute inset-0 bg-black/30 transition-opacity duration-500 motion-reduce:duration-0",
          shown ? "opacity-100" : "opacity-0",
        )}
      />
      {/* Edged with a hairline rather than a shadow: a shadow that reaches
          outside the sheet makes the browser repaint the whole sheet on
          every frame that anything inside it moves */}
      <div
        ref={sheetRef}
        tabIndex={-1}
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && e.propertyName === "transform" && shown) arrived()
        }}
        className={cn(
          "absolute inset-x-0 bottom-0 top-6 flex flex-col overflow-hidden rounded-t-3xl border-t border-border bg-background outline-none will-change-transform dark:border-transparent dark:ring-1 dark:ring-white/10 sm:top-12",
          "transition-transform duration-500 motion-reduce:duration-0",
          shown ? "translate-y-0" : "translate-y-full",
        )}
        style={{ transitionTimingFunction: "cubic-bezier(0.32, 0.72, 0, 1)" }}
      >
        {/* Header */}
        <div className="shrink-0 border-b border-border">
          <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-6">
            <div className="flex items-center gap-2">
              <span className="font-medium">Work</span>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums text-muted-foreground">
                {items.length}
              </span>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="-mr-2 rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Slides */}
        <div
          ref={trackRef}
          className={cn("relative min-h-0 flex-1 touch-pan-y select-none overflow-hidden", dotGrid)}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            pointer.current = null
            setDragX(null)
          }}
          onClickCapture={onClickCapture}
        >
          {/* Only the current slide and its neighbours exist, each moving on
              its own: one strip of every slide side by side would be a layer
              many screens wide for the browser to keep drawing */}
          {items.map((item, i) => {
            const offset = i - index
            if (Math.abs(offset) > (neighbours ? 1 : 0)) return null
            return (
              <div
                key={item.slug}
                className="absolute inset-0 will-change-transform"
                style={{
                  transform: `translate3d(calc(${offset * 100}% + ${dragX ?? 0}px), 0, 0)`,
                  transition: dragX !== null || reducedMotion ? "none" : `transform 600ms ${EASE}`,
                }}
              >
                <Slide item={item} active={offset === 0 && shown} offset={offset} reducedMotion={reducedMotion} />
              </div>
            )
          })}
        </div>

        {/* Says which piece is showing, for screen readers */}
        <p className="sr-only" aria-live="polite">
          {items[index] && `${items[index].company}, ${index + 1} of ${items.length}`}
        </p>

        {/* Pager */}
        <div className="shrink-0 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]">
          <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-6">
            <button
              type="button"
              onClick={() => go(index - 1)}
              disabled={index === 0}
              aria-label="Previous"
              className="-ml-2 rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center">
              {items.map((item, i) => (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Show ${item.company}`}
                  aria-current={i === index}
                  className="p-[9px]"
                >
                  {/* Opacity and scale only: animating width would redo layout every frame */}
                  <span
                    className={cn(
                      "block h-1.5 w-1.5 rounded-full bg-foreground transition-[opacity,transform] duration-300 motion-reduce:transition-none",
                      i === index ? "scale-125 opacity-100" : "opacity-20",
                    )}
                  />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => go(index + 1)}
              disabled={index === items.length - 1}
              aria-label="Next"
              className="-mr-2 rounded-full p-2 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

// Each slide builds itself when it becomes the current one: the card settles
// onto the table, the words follow, then its content starts playing
function Slide({
  item,
  active,
  offset,
  reducedMotion,
}: {
  item: CardItem
  active: boolean
  offset: number
  reducedMotion: boolean
}) {
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (!active) {
      setSettled(false)
      return
    }
    const t = window.setTimeout(() => setSettled(true), SETTLE_MS)
    return () => window.clearTimeout(t)
  }, [active])

  // Opacity and transform only, so this stays on the compositor
  const reveal = (delay: number) => ({
    className: cn(
      "transition-[opacity,transform] duration-700 motion-reduce:transition-none",
      active ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
    ),
    style: { transitionDelay: active ? `${delay}ms` : "0ms", transitionTimingFunction: EASE },
  })

  const meta = [kindLabel(item), item.year].filter(Boolean).join(" · ")

  return (
    <div
      // touch-pan-y: this scrolls up and down on its own, and would otherwise
      // take sideways swipes for itself, so they'd never reach the sheet
      className="flex h-full w-full touch-pan-y flex-col items-center gap-5 overflow-y-auto px-6 py-6"
      aria-hidden={offset !== 0}
      inert={offset !== 0 ? true : undefined}
    >
      {/* Sized by whichever runs out first: the width, 380px, or the height
          left after the header, pager and words (about 360px). The card and
          its words sit in the middle of the space between the header and the
          pager, by their auto margins: these shrink to nothing when the
          slide is taller than the space, so its top is never cut off. */}
      <div
        className="mt-auto w-[min(100%,380px,max(160px,calc((100dvh-360px)*0.8)))] shrink-0 will-change-transform"
        style={{
          transform: active ? "rotate(0deg) scale(1)" : `rotate(${offset < 0 ? -5 : 5}deg) scale(0.88)`,
          opacity: active ? 1 : 0.5,
          transition: reducedMotion ? "none" : `transform 800ms ${EASE}, opacity 500ms ease-out`,
        }}
      >
        <CardFace
          item={item}
          playing={active && settled && !reducedMotion}
          sizes="(max-width: 640px) 90vw, 380px"
          className="shadow-[0_1px_2px_rgb(0_0_0/0.04),0_24px_50px_-24px_rgb(0_0_0/0.4)]"
        />
      </div>

      <div className="mb-auto w-[min(100%,380px)] text-left">
        <div {...reveal(120)}>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-medium">{item.company}</h2>
            {item.featured && (
              <span className="rounded-full bg-blue-500 px-2 py-1 text-xs font-medium text-white shadow-sm">New</span>
            )}
          </div>
        </div>
        <div {...reveal(180)}>
          <p className="text-muted-foreground">{item.subtitle}</p>
        </div>
        <div {...reveal(240)}>
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="text-sm text-muted-foreground tabular-nums">{meta}</span>
            <CardActionLink item={item} draggable={false} />
          </div>
        </div>
      </div>
    </div>
  )
}
