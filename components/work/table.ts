"use client"

import { useEffect, useState } from "react"

// The work table's surface: a dotted notebook page
export const dotGrid =
  "bg-background [background-image:radial-gradient(circle_at_1px_1px,rgb(0_0_0/0.13)_1px,transparent_0)] dark:[background-image:radial-gradient(circle_at_1px_1px,rgb(255_255_255/0.12)_1px,transparent_0)] [background-size:16px_16px]"

export function usePrefersReducedMotion() {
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
