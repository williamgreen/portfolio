"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import WorkArt, { type ArtItem } from "./work-art"
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion"

// A case study in a list of them: its art, which plays while the pointer is
// on it (on touch screens, while it's mostly on screen), and its name
export default function WorkCard({ item, priority }: { item: ArtItem; priority?: boolean }) {
  const ref = useRef<HTMLAnchorElement>(null)
  const [hovered, setHovered] = useState(false)
  const [onScreen, setOnScreen] = useState(false)
  const [canHover, setCanHover] = useState(true)
  const reduced = usePrefersReducedMotion()

  useEffect(() => {
    setCanHover(window.matchMedia("(hover: hover)").matches)
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.7 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <Link
      ref={ref}
      href={`/work/${item.slug}`}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
      className="group block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4"
    >
      <div className="[container-type:inline-size]">
        <WorkArt
          item={item}
          playing={!reduced && (canHover ? hovered : onScreen)}
          width={560}
          priority={priority}
        />
      </div>
      <div className="mt-3 flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate">
          <span className="font-medium text-foreground">{item.title}</span>
          <span className="pl-2 text-muted-foreground">{item.subtitle.replace(/\.$/, "")}</span>
        </p>
        <span className="shrink-0 text-[13px] tabular-nums text-muted-foreground">{item.year}</span>
      </div>
    </Link>
  )
}
