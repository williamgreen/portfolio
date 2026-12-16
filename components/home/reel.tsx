"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import type { ArtItem } from "@/components/work/cover-art"
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion"
import { cn } from "@/lib/utils"
import GlassPill from "@/components/site/glass-pill"

// Where a project leads: a case study to its page here, an app to its own
// site
export const workHref = (item: ArtItem) =>
  item.kind === "case-study" || !item.externalLink ? `/work/${item.slug}` : item.externalLink

// How long each project shows before the next comes up
const TURN_MS = 1700

// The work, one project after another, quickly: over the grey, which stays
// put, each mock-up rises in from below as the last fades off out of the
// top (going back to an earlier one, the other way down). On a touch screen
// it can be swiped through, and turns go sideways instead, the way a swipe
// goes.
// Over its top a bar for each, the current one filling as it shows (the bar's own animation turns the reel, so pausing it pauses
// the reel). Pointing at the reel holds it there and plays it if it moves.
export default function Reel({ items, className }: { items: ArtItem[]; className?: string }) {
  const reduced = usePrefersReducedMotion()
  const ref = useRef<HTMLDivElement>(null)
  const [turn, setTurn] = useState(0)
  // The one before, leaving, while the current one comes in
  const [prev, setPrev] = useState<number | null>(null)
  // Whether the last turn went back along the bars
  const [back, setBack] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [onScreen, setOnScreen] = useState(false)

  const turnRef = useRef(0)
  // Onward unless a bar further back was picked; the reel's own turn from the
  // last project to the first still goes onward
  const show = (i: number, onward = i > turnRef.current) => {
    if (i === turnRef.current) return
    setBack(!onward)
    setPrev(turnRef.current)
    setTurn(i)
    turnRef.current = i
  }

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // A swipe across the reel, on a touch screen: left for the next project,
  // right for the one before, round from either end. The page still scrolls
  // up and down under a finger (touch-action), and a swipe isn't a tap, so
  // it doesn't open the project
  const swipe = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return
    swipe.current = { x: e.clientX, y: e.clientY }
    swiped.current = false
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const from = swipe.current
    swipe.current = null
    if (!from || e.pointerType !== "touch") return
    const dx = e.clientX - from.x
    const dy = e.clientY - from.y
    if (Math.abs(dx) < 30 || Math.abs(dx) < Math.abs(dy)) return
    swiped.current = true
    const n = items.length
    if (dx < 0) show((turnRef.current + 1) % n, true)
    else show((turnRef.current - 1 + n) % n, false)
  }

  const holding = hovered
  const paused = reduced || !onScreen || holding
  const current = items[turn]
  if (!current) return null
  const out = /^https?:/.test(workHref(current))

  return (
    <div ref={ref} className={cn("relative", className)}>
      <Link
        href={workHref(current)}
        {...(out ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        aria-label={`${current.title}: ${current.subtitle}`}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (swipe.current = null)}
        onClickCapture={(e) => {
          if (swiped.current) {
            e.preventDefault()
            swiped.current = false
          }
        }}
        draggable={false}
        className="group block touch-pan-y rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <div className="relative aspect-video select-none overflow-hidden rounded-[10px] cover-ground shadow-[0_1px_2px_rgb(0_0_0/0.03),0_8px_20px_-12px_rgb(0_0_0/0.14)] [isolation:isolate] dark:shadow-none">
          {/* The slides fade out under the bars: a mask that's clear down
              to just below them and solid by where the mock-ups start, so a
              slide rising off the top is gone before it reaches them, and
              one coming down from above comes out from under them (see
              .reel-mask) */}
          <div className="reel-mask absolute inset-0">
            {items.map((it, i) => (
              <Slide
                key={it.slug}
                item={it}
                state={i === turn ? "in" : i === prev ? "out" : "off"}
                // A turn's slide comes in from the side; the first, and any with
                // reduced motion, just appears
                animate={!reduced && prev !== null}
                back={back}
                playing={i === turn && hovered && !reduced}
              />
            ))}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 rounded-[10px] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.07)] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.06)]"
          />

          {/* The project's name on a pill of liquid glass in the middle, to
              open it: it fades in out of a blur when the reel is pointed at
              or focused. Not on touch screens, where nothing's pointed at
              and a tap on the reel opens it anyway. The link itself is the
              reel */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-[15] flex items-center justify-center [@media(hover:none)]:hidden"
          >
            <GlassPill className={cn("h-10 gap-1.5 px-5 text-sm font-medium text-white", "glass-on-hover")}>
              {current.title}
              <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} />
            </GlassPill>
          </div>
        </div>
      </Link>

      {/* A bar for each project, floating over the top of the reel like a
          story's; the current one fills as it shows. Pointing at the reel
          pauses the fill where it is, and leaving it carries on from there */}
      <div className="absolute inset-x-0 top-0 z-20 flex px-2 pt-0.5" role="group" aria-label="Projects">
        {items.map((it, i) => (
          <button
            key={it.slug}
            type="button"
            onClick={() => show(i)}
            onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
            onPointerLeave={() => setHovered(false)}
            aria-label={`Show ${it.title}`}
            aria-current={i === turn}
            className="group/bar flex-1 px-0.5 py-1"
          >
            <span className="relative block h-[2px] overflow-hidden rounded-full bg-black/[0.08] transition-colors group-hover/bar:bg-black/[0.16] dark:bg-white/[0.12] dark:group-hover/bar:bg-white/[0.22]">
              <span
                // Remounted each turn so the fill starts over
                key={i === turn ? `on-${turn}-${prev}` : "off"}
                onAnimationEnd={() => show((turn + 1) % items.length, true)}
                className={cn(
                  "absolute inset-y-0 left-0 w-full origin-left rounded-full bg-black/70 dark:bg-white/80",
                  // Ones already shown stay full, in the same colour as the
                  // one filling, as a story's do
                  i > turn && "scale-x-0",
                  i === turn && !reduced && "reel-fill",
                )}
                style={
                  i === turn && !reduced
                    ? {
                        animationDuration: `${TURN_MS}ms`,
                        animationPlayState: paused ? "paused" : "running",
                      }
                    : undefined
                }
              />
            </span>
          </button>
        ))}
      </div>

      {/* What's showing, for screen readers; the reel itself shows it */}
      <p className="sr-only" aria-live="polite">
        {current.title}: {current.subtitle}
      </p>
    </div>
  )
}

function Slide({
  item,
  state,
  animate,
  back,
  playing,
}: {
  item: ArtItem
  state: "in" | "out" | "off"
  animate: boolean
  back: boolean
  playing: boolean
}) {
  const still = item.reel ?? item.preview
  const video = item.reelVideo
  const vref = useRef<HTMLVideoElement>(null)
  const iref = useRef<HTMLImageElement>(null)

  // Decode the picture now, rather than when its turn comes
  useEffect(() => {
    iref.current?.decode().catch(() => {})
  }, [])
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const v = vref.current
    if (!v) return
    if (playing) {
      v.currentTime = 0
      v.play().catch(() => {})
    } else {
      v.pause()
      setShown(false)
    }
  }, [playing])

  return (
    <div
      aria-hidden="true"
      className={cn(
        "absolute inset-0",
        state === "in" && "z-[2]",
        state === "out" && "z-[1]",
        // Each slide keeps a layer of its own, and the ones not showing are
        // only see-through rather than hidden, so a turn starts with every
        // picture already drawn and only moves layers about
        "[will-change:transform,opacity]",
        state === "off" && "opacity-0",
        animate && state === "in" && (back ? "reel-in-back" : "reel-in"),
        animate && state === "out" && (back ? "reel-out-back" : "reel-out"),
      )}
    >
      {still && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={iref}
          src={still}
          alt=""
          draggable={false}
          decoding="async"
          className="absolute inset-0 h-full w-full translate-y-1.5 object-cover"
        />
      )}
      {/* The video is on the grey (it can't be see-through), so only the
          current slide has it: one leaving goes as its bare still */}
      {video && state === "in" && (
        <video
          ref={vref}
          muted
          loop
          playsInline
          preload="none"
          onPlaying={() => setShown(true)}
          className={cn(
            "absolute inset-0 h-full w-full translate-y-1.5 object-cover transition-opacity duration-200",
            shown && playing ? "opacity-100" : "opacity-0",
          )}
        >
          {video.map((src) => (
            <source key={src} src={src} type={src.endsWith(".webm") ? "video/webm" : "video/mp4"} />
          ))}
        </video>
      )}
    </div>
  )
}
