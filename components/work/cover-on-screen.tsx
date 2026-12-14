"use client"

import { useEffect, useRef, useState } from "react"
import CoverArt, { type ArtItem } from "./cover-art"
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion"

// A project's mockup that plays while it's mostly on screen
export default function CoverOnScreen({ item }: { item: ArtItem }) {
  const ref = useRef<HTMLDivElement>(null)
  const [onScreen, setOnScreen] = useState(false)
  const reduced = usePrefersReducedMotion()
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <div ref={ref}>
      <CoverArt item={item} playing={onScreen && !reduced} sizes="(max-width: 640px) 90vw, 540px" priority />
    </div>
  )
}
