"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import type { WorkItem } from "@/lib/work"
import { cn } from "@/lib/utils"

export type ArtItem = Omit<WorkItem, "body">

// A piece of work's preview: its browser window or phone on a soft grey, a
// hairline edge. Playing, its video fades in over the still (the video's
// first frame, so nothing jumps) and plays from the start; stopped, it fades
// back out and goes, so only what's playing decodes video.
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
  // The preview, and its video if it has one; else the cover
  const still = item.preview ?? item.coverImage?.src
  const video = item.preview ? item.previewVideo : item.coverVideo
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
        <Image src={still} alt="" fill sizes={sizes} quality={90} priority={priority} draggable={false} className="object-cover" />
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
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[10px] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.07)]" />
    </div>
  )
}
