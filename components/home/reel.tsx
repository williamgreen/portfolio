"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useTheme } from "next-themes"
import Link from "next/link"
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react"
import type { ArtItem } from "@/components/work/cover-art"
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion"
import { cn } from "@/lib/utils"
import GlassPill from "@/components/site/glass-pill"

// Where a project leads: a case study to its page here, an app to its own
// site
export const workHref = (item: ArtItem) =>
  item.kind === "case-study" || !item.externalLink ? `/work/${item.slug}` : item.externalLink

// How long each project shows before the next comes up: a still one
// briefly, one that moves long enough for its loop to play through
const TURN_MS = 1700
const VIDEO_TURN_MS = 4000 // as long as their loops (scripts/make-reel.py)
const turnMs = (item: ArtItem) => (item.reelVideo ? VIDEO_TURN_MS : TURN_MS)
// The rewind from the last back to the first, all in one go
const REWIND_MS = 1100

// The work, one project after another, quickly: over the grey, which stays
// put, each mock-up slides in from the right as the last slides off to the
// left, side by side (going back to an earlier one, the other way). On a
// touch screen it can be swiped through; pointed at, arrows either side
// step through it.
// Over its top a bar for each, the current one filling as it shows (the bar's
// own animation turns the reel, so pausing it pauses the reel). A project
// that moves plays as it shows. Pointing at the reel holds it there. Having
// shown the last, it rewinds back through them all to the first in one
// smooth run, the bars draining as it passes them (the arrows and swipes
// just go round, one turn like any other).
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
  const turnTo = (i: number, onward: boolean) => {
    setRewind(null)
    setBack(!onward)
    setPrev(turnRef.current)
    setTurn(i)
    turnRef.current = i
  }
  // A rewind under way: where it set off from (every slide side by side,
  // the strip running back along them all at once)
  const [rewind, setRewind] = useState<number | null>(null)
  useEffect(() => {
    if (rewind === null) return
    const t = window.setTimeout(() => setRewind(null), REWIND_MS)
    return () => clearTimeout(t)
  }, [rewind])
  // As it rewinds, the bars drain with the strip, read from where its first
  // slide is each frame: all full as it sets off, the first empty as it
  // arrives, ready to fill again
  const slidesRef = useRef<HTMLDivElement>(null)
  const bars = useRef<(HTMLSpanElement | null)[]>([])
  useLayoutEffect(() => {
    if (rewind === null) return
    const first = slidesRef.current?.children[0] as HTMLElement | undefined
    let raf = 0
    const frame = () => {
      if (first) {
        const at = -new DOMMatrix(getComputedStyle(first).transform).m41 / first.offsetWidth
        const q = (at * items.length) / rewind
        bars.current.forEach((b, i) => {
          if (b) b.style.transform = `scaleX(${Math.min(Math.max(q - i, 0), 1)})`
        })
      }
      raf = requestAnimationFrame(frame)
    }
    frame()
    return () => {
      cancelAnimationFrame(raf)
      bars.current.forEach((b) => b && (b.style.transform = ""))
    }
  }, [rewind, items.length])
  // A project picked: onward unless it's further back along the bars
  const show = (i: number, onward = i > turnRef.current) => {
    if (i !== turnRef.current) turnTo(i, onward)
  }
  // The next, or the one before, round from either end
  const step = (by: 1 | -1) => turnTo((turnRef.current + by + items.length) % items.length, by > 0)
  // The reel's own turn: on to the next, or from the last, the rewind
  const advance = () => {
    const from = turnRef.current
    if (from < items.length - 1 || reduced) return step(1)
    setBack(true)
    setPrev(null)
    setTurn(0)
    turnRef.current = 0
    setRewind(from)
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
    step(dx < 0 ? 1 : -1)
  }

  const holding = hovered
  const paused = reduced || !onScreen || holding || rewind !== null
  const current = items[turn]
  if (!current) return null
  const out = /^https?:/.test(workHref(current))

  return (
    // Pointing anywhere at it, the bars and arrows too, holds it
    <div
      ref={ref}
      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      className={cn("group relative", className)}
    >
      <Link
        href={workHref(current)}
        {...(out ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        aria-label={`${current.title}: ${current.subtitle}`}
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
        className="block touch-pan-y rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <div
          ref={slidesRef}
          className="relative aspect-video select-none overflow-hidden rounded-[10px] cover-ground shadow-[0_1px_2px_rgb(0_0_0/0.03),0_8px_20px_-12px_rgb(0_0_0/0.14)] [isolation:isolate] dark:shadow-none"
        >
          {items.map((it, i) => (
            <Slide
              key={it.slug}
              item={it}
              state={i === turn ? "in" : i === prev || i === rewind ? "out" : "off"}
              // A turn's slide comes in from the side; the first, and any with
              // reduced motion, just appears
              animate={!reduced && prev !== null}
              back={back}
              // Rewinding, where it is along the strip as the run sets off
              // and as it ends
              strip={rewind === null ? null : [i - rewind, i]}
              playing={i === turn && onScreen && !reduced && rewind === null}
              still={reduced}
            />
          ))}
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

      {/* Back and on, either side, on the same liquid glass as the name,
          coming in with it when the reel's pointed at (not on touch screens,
          where it's swiped) */}
      {(
        [
          [-1, "Previous project", ChevronLeft, "left-3"],
          [1, "Next project", ChevronRight, "right-3"],
        ] as const
      ).map(([by, label, Icon, side]) => (
        <button
          key={by}
          type="button"
          onClick={() => step(by)}
          aria-label={label}
          className={cn(
            "absolute top-1/2 z-20 flex -translate-y-1/2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:none)]:hidden",
            side,
          )}
        >
          <GlassPill className="glass-on-hover h-10 w-10 justify-center text-white">
            <Icon className="h-4 w-4" strokeWidth={2.25} />
          </GlassPill>
        </button>
      ))}

      {/* A bar for each project, floating over the top of the reel like a
          story's; the current one fills as it shows. Pointing at the reel
          pauses the fill where it is, and leaving it carries on from there */}
      <div className="absolute inset-x-0 top-0 z-20 flex px-2 pt-0.5" role="group" aria-label="Projects">
        {items.map((it, i) => (
          <button
            key={it.slug}
            type="button"
            onClick={() => show(i)}
            aria-label={`Show ${it.title}`}
            aria-current={i === turn}
            className="group/bar flex-1 px-0.5 py-1"
          >
            <span className="relative block h-[2px] overflow-hidden rounded-full bg-black/[0.08] transition-colors group-hover/bar:bg-black/[0.16] dark:bg-white/[0.12] dark:group-hover/bar:bg-white/[0.22]">
              <span
                // Remounted each turn so the fill starts over
                key={i === turn ? `on-${turn}-${prev}` : "off"}
                ref={(el) => {
                  bars.current[i] = el
                }}
                onAnimationEnd={advance}
                className={cn(
                  "absolute inset-y-0 left-0 w-full origin-left rounded-full bg-black/70 dark:bg-white/80",
                  // Ones already shown stay full, in the same colour as the
                  // one filling, as a story's do
                  i > turn && "scale-x-0",
                  i === turn && !reduced && rewind === null && "reel-fill",
                )}
                style={
                  i === turn && !reduced
                    ? {
                        animationDuration: `${turnMs(it)}ms`,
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
  strip,
  playing,
  still: resting,
}: {
  item: ArtItem
  state: "in" | "out" | "off"
  animate: boolean
  back: boolean
  // Rewinding: how many widths along it sets off and ends up
  strip: [number, number] | null
  playing: boolean
  // With reduced motion: never played, it rests on its loop's last frame
  still: boolean
}) {
  const still = item.reel ?? item.preview
  // In dark mode, the one on the dark grey
  const { resolvedTheme } = useTheme()
  const video = (resolvedTheme === "dark" && item.reelVideoDark) || item.reelVideo
  const src = video?.[0]
  const vref = useRef<HTMLVideoElement>(null)
  const iref = useRef<HTMLImageElement>(null)

  // Decode the picture now, rather than when its turn comes
  useEffect(() => {
    iref.current?.decode().catch(() => {})
  }, [])
  const [shown, setShown] = useState(false)

  // Shown once its first frame's in (or, resting, its last). It's in the
  // page as served, so it can be ready before this is listening: look then
  // too
  const ready = (v: HTMLVideoElement) => {
    if (!resting) return setShown(true)
    v.currentTime = Math.max(v.duration - 0.05, 0)
  }
  useEffect(() => {
    const v = vref.current
    if (v && v.readyState >= 2) ready(v)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, resting])

  // Played once from the start each time it comes in, then resting on its
  // last frame (it doesn't loop: the reel can turn a moment after it ends,
  // and its first frame isn't where it ends up); stopped, it stays where
  // it got to (going off, its slide carries that frame off with it), and
  // once its slide's gone it's set back to the start, ready for next time
  useEffect(() => {
    const v = vref.current
    if (!v || resting) return
    if (playing) {
      v.currentTime = 0
      v.play().catch(() => {})
    } else v.pause()
  }, [playing, src, resting])
  useEffect(() => {
    const v = vref.current
    if (v && state === "off" && !resting && v.readyState > 0) v.currentTime = 0
  }, [state, resting])

  return (
    <div
      aria-hidden="true"
      style={
        strip ? ({ "--from": `${strip[0] * 100}%`, "--to": `${strip[1] * 100}%` } as React.CSSProperties) : undefined
      }
      className={cn(
        "absolute inset-0",
        state === "in" && "z-[2]",
        state === "out" && "z-[1]",
        // Each slide keeps a layer of its own, and the ones not showing are
        // only see-through rather than hidden, so a turn starts with every
        // picture already drawn and only moves layers about
        "[will-change:transform,opacity]",
        state === "off" && !strip && "opacity-0",
        strip
          ? "reel-strip"
          : [
              animate && state === "in" && (back ? "reel-in-back" : "reel-in"),
              animate && state === "out" && (back ? "reel-out-back" : "reel-out"),
            ],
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
      {/* Every slide's video is loaded from the first, so each starts the
          moment its slide comes in. Its first frame is the still under it,
          so it shows as soon as it's ready, with nothing to fade. It's on
          the grey (it can't be see-through), so it's only shown on a slide
          that's showing, and two that show at once are side by side, never
          over each other. Keyed by theme, so switching loads the other */}
      {video && (
        <video
          key={src}
          ref={vref}
          muted
          playsInline
          preload="auto"
          onLoadedData={(e) => ready(e.currentTarget)}
          onSeeked={() => resting && setShown(true)}
          className={cn("absolute inset-0 h-full w-full translate-y-1.5 object-cover", !shown && "opacity-0")}
        >
          {video.map((src) => (
            <source key={src} src={src} type={src.endsWith(".webm") ? "video/webm" : "video/mp4"} />
          ))}
        </video>
      )}
    </div>
  )
}
