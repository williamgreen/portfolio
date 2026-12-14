"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import CoverArt, { type ArtItem } from "./cover-art"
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
      <CoverArt
        item={item}
        playing={!reduced && (canHover ? hovered : onScreen)}
        sizes="(max-width: 640px) 90vw, 270px"
        priority={priority}
        className="transition-shadow duration-200 group-hover:shadow-[0_12px_30px_-16px_rgb(0_0_0/0.3)]"
      />
      <div className="mt-3 flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate">
          <span className="font-medium text-foreground">{item.title}</span>
          <span className="pl-2 text-muted-foreground">{item.subtitle.replace(/\.$/, "")}</span>
        </p>
        <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 self-center text-neutral-400 transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:text-foreground" />
      </div>
    </Link>
  )
}
