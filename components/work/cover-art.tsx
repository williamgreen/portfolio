"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import type { WorkItem } from "@/lib/work"
import { cn } from "@/lib/utils"

export type ArtItem = Omit<WorkItem, "body">

// A piece of work's mockup: its devices on a soft grey, a hairline edge. Playing, its video fades in over the still (the
// video's first frame, so nothing jumps) and plays from the start; stopped,
// it fades back out and goes, so only what's playing decodes video.
//
// Stills cut out on transparency show the grey behind them. Those on white
// get it laid over the picture, multiplied, through a mask of the white round
// the devices, so it tints the white and never the screens. The
// devices don't move in the videos, so one mask serves every frame.
export default function CoverArt({
  item,
  playing,
  sizes = "400px",
  priority,
  className,
}: {
  item: ArtItem
  playing: boolean
  sizes?: string
  priority?: boolean
  className?: string
}) {
  const still = item.coverStill ?? item.coverImage?.src
  const video = item.coverVideo
  const ref = useRef<HTMLVideoElement>(null)
  const [mounted, setMounted] = useState(false)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    if (playing) {
      setMounted(true)
      return
    }
    setShown(false)
    const t = window.setTimeout(() => setMounted(false), 220)
    return () => window.clearTimeout(t)
  }, [playing])

  useEffect(() => {
    const v = ref.current
    if (!v) return
    if (playing) v.play().catch(() => {})
    else v.pause()
  }, [playing, mounted])

  return (
    <div
      role="img"
      aria-label={[item.title, item.subtitle].filter(Boolean).join(". ")}
      className={cn("relative aspect-square select-none overflow-hidden rounded-[10px] cover-ground", className)}
    >
      {still && (
        <Image src={still} alt="" fill sizes={sizes} priority={priority} draggable={false} className="object-cover" />
      )}
      {mounted && video && (
        <video
          ref={ref}
          muted
          loop
          autoPlay
          playsInline
          preload="auto"
          aria-hidden="true"
          onPlaying={() => setShown(true)}
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-opacity",
            shown ? "opacity-100 duration-300" : "opacity-0 duration-200",
          )}
        >
          {video.map((src) => (
            <source key={src} src={src} type={src.endsWith(".webm") ? "video/webm" : "video/mp4"} />
          ))}
        </video>
      )}
      {item.coverMask && (
        <div
          aria-hidden="true"
          className="cover-ground pointer-events-none absolute inset-0 mix-blend-multiply"
          style={{
            maskImage: `url(${item.coverMask})`,
            WebkitMaskImage: `url(${item.coverMask})`,
            maskSize: "100% 100%",
            WebkitMaskSize: "100% 100%",
          }}
        />
      )}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[10px] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.07)]" />
    </div>
  )
}
