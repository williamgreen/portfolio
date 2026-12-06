"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, ArrowRight, ArrowUpRight, X } from "lucide-react"
import { cn } from "@/lib/utils"
import type { WorkItem } from "@/lib/work"

export type StackItem = Omit<WorkItem, "body">

// Where each card under the top one rests, like prints dropped on a desk.
// x/y in px, r in degrees. Cards deeper than this list reuse the last spot.
const FAN = [
  { x: 0, y: 0, r: -1.5 },
  { x: -16, y: 10, r: -7 },
  { x: 18, y: 14, r: 6 },
  { x: -4, y: 22, r: 11 },
]
const AUTO_MS = 3600
const FLY_MS = 380
// How long a slide takes to arrive before its video starts
const SETTLE_MS = 450
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)"

const dotGrid =
  "bg-neutral-50 dark:bg-neutral-900 [background-image:radial-gradient(circle_at_1px_1px,rgb(0_0_0/0.14)_1px,transparent_0)] dark:[background-image:radial-gradient(circle_at_1px_1px,rgb(255_255_255/0.12)_1px,transparent_0)] [background-size:16px_16px]"

const cardShape = "relative overflow-hidden rounded-2xl bg-white ring-1 ring-black/5"

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)")
    const update = () => setReduced(mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [])
  return reduced
}

// The card's finished still. Projects without a card fall back to their
// square cover, sat at the bottom of a white card.
function CardStill({ item, sizes, src }: { item: StackItem; sizes: string; src?: string }) {
  const image = src ?? item.card?.image
  if (image) {
    return <Image src={image} alt="" fill sizes={sizes} draggable={false} className="object-cover" />
  }
  if (!item.coverImage) return null
  return (
    <div className="absolute inset-x-0 bottom-0 aspect-square">
      <Image
        src={item.coverImage.src}
        alt=""
        fill
        sizes={sizes}
        draggable={false}
        className="object-contain object-bottom"
      />
    </div>
  )
}

/* ------------------------------------------------------------------------ */
/* The stack on the page                                                    */
/* ------------------------------------------------------------------------ */

export default function WorkStack({ items }: { items: StackItem[] }) {
  const [order, setOrder] = useState(() => items.map((_, i) => i))
  const [leaving, setLeaving] = useState<{ index: number; dir: number } | null>(null)
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null)
  const [hovered, setHovered] = useState(false)
  const [inView, setInView] = useState(false)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const reducedMotion = usePrefersReducedMotion()

  const tableRef = useRef<HTMLDivElement>(null)
  const pointer = useRef<{ id: number; x: number; y: number; t: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)

  const top = order[0]

  // Sends the top card flying off, then tucks it under the pile
  const shuffle = useCallback(
    (dir: number) => {
      if (leaving) return
      setLeaving({ index: order[0], dir })
      window.setTimeout(() => {
        setOrder((o) => [...o.slice(1), o[0]])
        setLeaving(null)
      }, FLY_MS)
    },
    [leaving, order],
  )

  useEffect(() => {
    const el = tableRef.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.4 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Shuffles by itself while it's on screen and nobody is touching it
  useEffect(() => {
    if (!inView || hovered || drag || leaving || viewerIndex !== null || reducedMotion) return
    if (items.length < 2) return
    const t = window.setTimeout(() => shuffle(-1), AUTO_MS)
    return () => window.clearTimeout(t)
  }, [inView, hovered, drag, leaving, viewerIndex, reducedMotion, items.length, shuffle, order])

  const onPointerDown = (e: React.PointerEvent) => {
    // A touch swipe is never followed by a click, so don't let it leave the
    // next tap swallowed: each press starts fresh
    suppressClick.current = false
    if (leaving || (e.pointerType === "mouse" && e.button !== 0)) return
    pointer.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const p = pointer.current
    if (!p || p.id !== e.pointerId) return
    const dx = e.clientX - p.x
    const dy = e.clientY - p.y
    if (!p.moved && Math.hypot(dx, dy) > 6) p.moved = true
    if (p.moved) setDrag({ x: dx, y: dy * 0.4 })
  }

  const onPointerUp = (e: React.PointerEvent) => {
    const p = pointer.current
    pointer.current = null
    if (!p || p.id !== e.pointerId) return
    if (!p.moved) return // a tap: the click handler opens the viewer
    suppressClick.current = true
    const dx = e.clientX - p.x
    const velocity = Math.abs(dx) / Math.max(1, performance.now() - p.t)
    setDrag(null)
    if (Math.abs(dx) > 70 || velocity > 0.6) shuffle(Math.sign(dx) || 1)
  }

  const onClick = () => {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    setViewerIndex(top)
  }

  const spread = hovered && !drag ? 1.7 : 1

  return (
    <>
      <div
        ref={tableRef}
        className={cn(
          "relative -mx-6 sm:mx-0 sm:rounded-3xl border-y sm:border border-border overflow-hidden",
          dotGrid,
        )}
      >
        {/* Table labels */}
        <div className="absolute inset-x-0 top-0 flex items-center justify-between px-6 sm:px-5 pt-4 text-xs text-muted-foreground tabular-nums select-none pointer-events-none">
          <span>
            {String(top + 1).padStart(2, "0")}
            <span className="text-muted-foreground/50"> / {String(items.length).padStart(2, "0")}</span>
          </span>
          <span className="hidden sm:inline">Drag to shuffle · Click to open</span>
          <span className="sm:hidden">Swipe to shuffle · Tap to open</span>
        </div>

        <div className="relative h-[440px] sm:h-[480px] flex items-center justify-center">
          <button
            type="button"
            aria-label={`Browse ${items.length} projects, starting with ${items[top]?.company}`}
            onClick={onClick}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => {
              pointer.current = null
              setDrag(null)
            }}
            onMouseEnter={() => setHovered(true)}
            onMouseLeave={() => setHovered(false)}
            className="relative mt-4 w-[min(64vw,288px)] aspect-[4/5] touch-pan-y select-none cursor-grab active:cursor-grabbing rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-neutral-50"
          >
            {items.map((item, i) => {
              const depth = order.indexOf(i)
              const isTop = depth === 0
              const isLeaving = leaving?.index === i
              const spot = FAN[Math.min(depth, FAN.length - 1)]
              let transform = `translate3d(${spot.x * spread}px, ${spot.y * spread}px, 0) rotate(${spot.r * spread}deg) scale(${1 - depth * 0.035})`
              if (isLeaving) {
                transform = `translate3d(${leaving.dir * 115}%, -24px, 0) rotate(${leaving.dir * 16}deg)`
              } else if (isTop && drag) {
                transform = `translate3d(${drag.x}px, ${drag.y}px, 0) rotate(${spot.r + drag.x * 0.06}deg)`
              }
              return (
                // Only transform changes here, and each card keeps its own
                // layer, so moving them never repaints the images or shadows
                <div
                  key={item.slug}
                  className={cn(
                    cardShape,
                    "absolute inset-0 will-change-transform shadow-[0_10px_30px_-12px_rgb(0_0_0/0.3)]",
                  )}
                  style={{
                    zIndex: isLeaving ? items.length + 1 : items.length - depth,
                    transform,
                    transition: isTop && drag ? "none" : `transform ${isLeaving ? FLY_MS : 650}ms ${EASE}`,
                  }}
                >
                  <CardStill item={item} sizes="(max-width: 640px) 64vw, 288px" />
                </div>
              )
            })}
          </button>
        </div>
      </div>

      {viewerIndex !== null && (
        <WorkViewer items={items} startIndex={viewerIndex} onClose={() => setViewerIndex(null)} />
      )}
    </>
  )
}

/* ------------------------------------------------------------------------ */
/* The sheet you flick through                                              */
/* ------------------------------------------------------------------------ */

function WorkViewer({
  items,
  startIndex,
  onClose,
}: {
  items: StackItem[]
  startIndex: number
  onClose: () => void
}) {
  const [index, setIndex] = useState(startIndex)
  const [shown, setShown] = useState(false)
  const [dragX, setDragX] = useState<number | null>(null)
  const pointer = useRef<{ id: number; x: number; y: number; t: number; axis: "x" | "y" | null } | null>(null)
  const swiped = useRef(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const reducedMotion = usePrefersReducedMotion()

  const close = useCallback(() => {
    setShown(false)
    window.setTimeout(onClose, reducedMotion ? 0 : 420)
  }, [onClose, reducedMotion])

  const go = useCallback(
    (to: number) => setIndex(Math.max(0, Math.min(items.length - 1, to))),
    [items.length],
  )

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const raf = requestAnimationFrame(() => setShown(true))
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    sheetRef.current?.focus({ preventScroll: true })
    // Everything behind the sheet is out of reach while it's open, for Tab
    // and for screen readers
    const behind = Array.from(document.body.children).filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el !== dialogRef.current && !el.inert,
    )
    behind.forEach((el) => (el.inert = true))
    return () => {
      behind.forEach((el) => (el.inert = false))
      cancelAnimationFrame(raf)
      document.body.style.overflow = prevOverflow
      opener?.focus({ preventScroll: true })
    }
  }, [])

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
  // A swipe that ends on a link shouldn't also follow it
  const onClickCapture = (e: React.MouseEvent) => {
    if (swiped.current) {
      swiped.current = false
      e.preventDefault()
      e.stopPropagation()
    }
  }

  return createPortal(
    <div ref={dialogRef} className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Work">
      <div
        onClick={close}
        className={cn(
          "absolute inset-0 bg-black/30 transition-opacity duration-500 motion-reduce:duration-0",
          shown ? "opacity-100" : "opacity-0",
        )}
      />
      <div
        ref={sheetRef}
        tabIndex={-1}
        className={cn(
          "outline-none absolute inset-x-0 bottom-0 top-6 sm:top-12 flex flex-col rounded-t-3xl overflow-hidden bg-background shadow-2xl will-change-transform",
          "transition-transform duration-500 motion-reduce:duration-0",
          shown ? "translate-y-0" : "translate-y-full",
        )}
        style={{ transitionTimingFunction: "cubic-bezier(0.32, 0.72, 0, 1)" }}
      >
        {/* Header */}
        <div className="shrink-0 border-b border-border">
          <div className="max-w-2xl mx-auto px-6 h-14 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-medium">Work</span>
              <span className="text-xs tabular-nums rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                {items.length}
              </span>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="Close"
              className="-mr-2 p-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Slides */}
        <div
          ref={trackRef}
          className={cn("relative flex-1 min-h-0 overflow-hidden select-none touch-pan-y", dotGrid)}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            pointer.current = null
            setDragX(null)
          }}
          onClickCapture={onClickCapture}
        >
          <div
            className="flex h-full will-change-transform"
            style={{
              transform: `translate3d(calc(${-index * 100}% + ${dragX ?? 0}px), 0, 0)`,
              transition: dragX !== null ? "none" : `transform 600ms ${EASE}`,
            }}
          >
            {items.map((item, i) => (
              <Slide
                key={item.slug}
                item={item}
                active={i === index && shown}
                offset={i - index}
                reducedMotion={reducedMotion}
              />
            ))}
          </div>
        </div>

        {/* Pager */}
        <div className="shrink-0 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]">
          <div className="max-w-2xl mx-auto px-6 h-16 flex items-center justify-between">
            <button
              type="button"
              onClick={() => go(index - 1)}
              disabled={index === 0}
              aria-label="Previous project"
              className="p-2 -ml-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center">
              {items.map((item, i) => (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Show ${item.company}`}
                  aria-current={i === index}
                  className="p-1.5"
                >
                  {/* Opacity and scale only: animating width would redo layout every frame */}
                  <span
                    className={cn(
                      "block w-1.5 h-1.5 rounded-full bg-foreground transition-[opacity,transform] duration-300",
                      i === index ? "opacity-100 scale-125" : "opacity-20",
                    )}
                  />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => go(index + 1)}
              disabled={index === items.length - 1}
              aria-label="Next project"
              className="p-2 -mr-2 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

// The current slide's video. It only exists while its slide is the current
// one and has arrived, so one video decodes at a time, and it fades in over
// the poster once it is actually playing.
function CardVideo({ sources, label }: { sources: string[]; label: string }) {
  const [playing, setPlaying] = useState(false)
  return (
    <video
      aria-label={label}
      muted
      loop
      autoPlay
      playsInline
      preload="auto"
      onPlaying={() => setPlaying(true)}
      className={cn(
        "absolute inset-0 h-full w-full object-cover transition-opacity duration-200",
        playing ? "opacity-100" : "opacity-0",
      )}
    >
      {sources.map((src) => (
        <source key={src} src={src} type={src.endsWith(".webm") ? "video/webm" : "video/mp4"} />
      ))}
    </video>
  )
}

// Each slide builds itself when it becomes the current one: the card drops
// onto the table, then the words follow, then its video starts.
function Slide({
  item,
  active,
  offset,
  reducedMotion,
}: {
  item: StackItem
  active: boolean
  offset: number
  reducedMotion: boolean
}) {
  const external = Boolean(item.externalLink)
  const href = item.externalLink ?? `/work/${item.slug}`
  const linkProps = external ? { target: "_blank", rel: "noopener noreferrer" } : {}

  const [settled, setSettled] = useState(false)
  useEffect(() => {
    if (!active) {
      setSettled(false)
      return
    }
    const t = window.setTimeout(() => setSettled(true), SETTLE_MS)
    return () => window.clearTimeout(t)
  }, [active])

  const video = !reducedMotion && item.card?.video
  // With a video to come, show its first frame so it starts without a jump
  const stillSrc = video ? (item.card?.poster ?? item.card?.image) : item.card?.image

  // Opacity and transform only, so this stays on the compositor
  const reveal = (delay: number) => ({
    className: cn(
      "transition-[opacity,transform] duration-700 motion-reduce:transition-none",
      active ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3",
    ),
    style: { transitionDelay: active ? `${delay}ms` : "0ms", transitionTimingFunction: EASE },
  })

  // Off-screen slides only need rendering when they're next door
  const near = Math.abs(offset) <= 1

  return (
    <div
      className="w-full shrink-0 h-full overflow-y-auto flex flex-col items-center justify-[safe_center] gap-5 px-6 py-6"
      aria-hidden={offset !== 0}
      inert={offset !== 0 ? true : undefined}
    >
      {/* Sized by whichever runs out first: the width, 380px, or the height
          left after the header, pager and words (about 360px) */}
      <Link
        href={href}
        {...linkProps}
        draggable={false}
        aria-label={`${item.company}: ${item.subtitle}`}
        className="block shrink-0 w-[min(100%,380px,max(160px,calc((100dvh-360px)*0.8)))] aspect-[4/5] rounded-2xl will-change-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        style={{
          transform: active ? "rotate(0deg) scale(1)" : `rotate(${offset < 0 ? -5 : 5}deg) scale(0.88)`,
          opacity: active ? 1 : 0.5,
          transition: `transform 800ms ${EASE}, opacity 500ms ease-out`,
        }}
      >
        <div className={cn(cardShape, "h-full shadow-[0_20px_50px_-20px_rgb(0_0_0/0.35)]")}>
          {near && <CardStill item={item} src={stillSrc} sizes="(max-width: 640px) 90vw, 380px" />}
          {video && active && settled && <CardVideo sources={video} label={item.coverImage?.alt || item.title} />}
        </div>
      </Link>

      <div className="w-[min(100%,380px)] text-left">
        <div {...reveal(120)}>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-medium">{item.company}</h2>
            {item.featured && (
              <span className="text-xs bg-blue-500 text-white px-2 py-1 rounded-full font-medium shadow-sm">
                New
              </span>
            )}
          </div>
        </div>
        <div {...reveal(180)}>
          <p className="text-muted-foreground">{item.subtitle}</p>
        </div>
        <div {...reveal(240)}>
          <div className="mt-4 flex items-center justify-between">
            <span className="text-sm text-muted-foreground tabular-nums">{item.year}</span>
            <Link
              href={href}
              {...linkProps}
              draggable={false}
              className="group inline-flex items-center gap-1 rounded-full bg-foreground text-background text-sm px-4 py-2 hover:bg-neutral-700 transition-colors"
            >
              {external ? "Visit site" : "Read more"}
              {external ? (
                <ArrowUpRight className="w-4 h-4 transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
              ) : (
                <ArrowRight className="w-4 h-4 transition-transform motion-safe:group-hover:translate-x-0.5" />
              )}
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
