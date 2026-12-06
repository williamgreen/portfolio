"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import CardFace, { type CardItem } from "./card-face"
import { usePrefersReducedMotion } from "./table"

// A case study on the case studies page. It plays while the pointer is on it,
// or, on touch screens, while it's mostly on screen.
export default function CaseStudyCard({ item, priority }: { item: CardItem; priority?: boolean }) {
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

  const playing = !reduced && (canHover ? hovered : onScreen)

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
      <div className="transition-transform duration-500 ease-out motion-safe:group-hover:-translate-y-1 motion-safe:group-hover:rotate-[-0.6deg]">
        <CardFace
          item={item}
          playing={playing}
          priority={priority}
          sizes="(max-width: 768px) 90vw, 320px"
          className="shadow-[0_0_0_1px_rgb(0_0_0/0.04),0_1px_2px_rgb(0_0_0/0.05),0_14px_34px_-18px_rgb(0_0_0/0.3)]"
        />
      </div>
      <div className="mt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">{item.company}</p>
          <p className="text-muted-foreground">{item.subtitle}</p>
        </div>
        <span className="flex shrink-0 items-center gap-1 pt-0.5 text-sm text-muted-foreground tabular-nums group-hover:text-foreground">
          {item.year}
          <ArrowRight className="h-4 w-4 transition-transform motion-safe:group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  )
}
