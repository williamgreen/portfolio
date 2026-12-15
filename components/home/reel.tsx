"use client"

import { createContext, useContext, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight, ArrowUpRight } from "lucide-react"
import type { ArtItem } from "@/components/work/cover-art"
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion"
import { cn } from "@/lib/utils"

// Where a project leads: a case study to its page here, an app to its own
// site
export const workHref = (item: ArtItem) =>
  item.kind === "case-study" || !item.externalLink ? `/work/${item.slug}` : item.externalLink

// How long each project shows before the next comes up
const TURN_MS = 1700

// The project the list is pointing at, if any: the reel holds on it
const Held = createContext<{ held: number | null; hold: (i: number | null) => void }>({
  held: null,
  hold: () => {},
})

export function ReelProvider({ children }: { children: React.ReactNode }) {
  const [held, hold] = useState<number | null>(null)
  return <Held.Provider value={{ held, hold }}>{children}</Held.Provider>
}

export const useHold = () => useContext(Held).hold

// The work, one project after another, quickly: each comes up from below as
// the last sinks back. Under it a bar for each, the current one filling as
// it shows (the bar's own animation turns the reel, so pausing it pauses
// the reel). Pointing at a project in the list, or at the reel, holds it
// there and plays it if it moves.
export default function Reel({ items, className }: { items: ArtItem[]; className?: string }) {
  const reduced = usePrefersReducedMotion()
  const { held } = useContext(Held)
  const ref = useRef<HTMLDivElement>(null)
  const [turn, setTurn] = useState(0)
  // The one before, sinking back, while the current one comes up
  const [prev, setPrev] = useState<number | null>(null)
  const [hovered, setHovered] = useState(false)
  const [onScreen, setOnScreen] = useState(false)

  const turnRef = useRef(0)
  const show = (i: number) => {
    if (i === turnRef.current) return
    setPrev(turnRef.current)
    setTurn(i)
    turnRef.current = i
  }

  // Held from the list: go straight to it
  useEffect(() => {
    if (held !== null) show(held)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [held])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const holding = hovered || held !== null
  const paused = reduced || !onScreen || holding
  const current = items[turn]
  if (!current) return null
  const out = /^https?:/.test(workHref(current))
  const Arrow = out ? ArrowUpRight : ArrowRight

  return (
    <div ref={ref} className={className}>
      <Link
        href={workHref(current)}
        {...(out ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        aria-label={`${current.title}: ${current.subtitle}`}
        onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        className="group block rounded-[10px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <div className="relative aspect-video select-none overflow-hidden rounded-[10px] cover-ground shadow-[0_1px_2px_rgb(0_0_0/0.03),0_8px_20px_-12px_rgb(0_0_0/0.14)] [isolation:isolate]">
          {items.map((it, i) => (
            <Slide
              key={it.slug}
              item={it}
              state={i === turn ? "in" : i === prev ? "out" : "off"}
              // A turn's slide comes up from below; the first, and any with
              // reduced motion, just appears
              animate={!reduced && prev !== null}
              playing={i === turn && (hovered || held === i) && !reduced}
            />
          ))}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 rounded-[10px] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.07)]"
          />
        </div>
      </Link>

      {/* A bar for each project; the current one fills as it shows. Held on
          one (from the list, or pointing at the reel), only that one is
          filled, so it's clear which it is */}
      <div className="-mx-1 mt-1 flex" role="group" aria-label="Projects">
        {items.map((it, i) => (
          <button
            key={it.slug}
            type="button"
            onClick={() => show(i)}
            aria-label={`Show ${it.title}`}
            aria-current={i === turn}
            className="group/bar flex-1 px-1 py-2"
          >
            <span className="relative block h-[2px] overflow-hidden rounded-full bg-neutral-200 transition-colors group-hover/bar:bg-neutral-300 dark:bg-neutral-800 dark:group-hover/bar:bg-neutral-700">
              <span
                // Remounted each turn so the fill starts over
                key={i === turn ? `on-${turn}-${prev}-${holding}` : "off"}
                onAnimationEnd={() => show((turn + 1) % items.length)}
                className={cn(
                  "absolute inset-y-0 left-0 rounded-full bg-foreground",
                  i !== turn && (i < turn && !holding ? "w-full opacity-30" : "w-0"),
                  i === turn && (reduced || holding ? "w-full" : "reel-fill"),
                )}
                style={
                  i === turn && !reduced && !holding
                    ? { animationDuration: `${TURN_MS}ms`, animationPlayState: paused ? "paused" : "running" }
                    : undefined
                }
              />
            </span>
          </button>
        ))}
      </div>

      {/* What's showing, and where it goes */}
      <div className="mt-1 flex items-baseline justify-between gap-3 text-sm leading-5">
        <p className="min-w-0 truncate" aria-live="polite">
          <span className="font-medium text-foreground">{current.title}</span>{" "}
          <span className="text-muted-foreground">{current.subtitle.replace(/\.$/, "")}</span>
        </p>
        <span
          aria-hidden="true"
          className={cn(
            "flex shrink-0 items-center gap-0.5 tabular-nums transition-colors duration-200",
            hovered ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {hovered ? (
            <>
              View <Arrow className="h-3.5 w-3.5" />
            </>
          ) : (
            `${String(turn + 1).padStart(2, "0")}/${String(items.length).padStart(2, "0")}`
          )}
        </span>
      </div>
    </div>
  )
}

function Slide({
  item,
  state,
  animate,
  playing,
}: {
  item: ArtItem
  state: "in" | "out" | "off"
  animate: boolean
  playing: boolean
}) {
  const still = item.reel ?? item.preview
  const video = item.reelVideo
  const vref = useRef<HTMLVideoElement>(null)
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
        "absolute inset-0 cover-ground",
        state === "in" && "z-[2]",
        state === "out" && "z-[1]",
        state === "off" && "invisible",
        animate && state === "in" && "reel-in",
        animate && state === "out" && "reel-out",
      )}
    >
      {still && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={still} alt="" draggable={false} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      )}
      {video && state !== "off" && (
        <video
          ref={vref}
          muted
          loop
          playsInline
          preload="none"
          onPlaying={() => setShown(true)}
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-opacity duration-200",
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
