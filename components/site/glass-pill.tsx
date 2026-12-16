"use client"

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { lensMap } from "@/lib/glass"
import { cn } from "@/lib/utils"

// Liquid glass, as iOS draws it, in a pill: what's behind it darkened a
// little and seen clearly through the flat middle, then bent and magnified
// across a rounded bevel at the rim, as through the edge of a thick lens,
// with the colours parting slightly there as real glass does; light caught
// along the top and, more faintly, the bottom (see .glass-pill).
//
// The bending is an SVG filter used as a backdrop-filter, which only
// Chromium browsers draw. Its lens is drawn (lib/glass.ts) to the pill's
// own size. Elsewhere the pill is the same glass, frosted instead of bent.

// The bevel's width, how far it bends what's behind it at the rim (px), how
// far the colours part there (a share of the bend), and the frost
const BEVEL = 14
const BEND = 17
const SPREAD = 0.05
const FROST = 0.4

// Keep each channel of a displaced picture, and lose the others
const CHANNEL = {
  r: "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0",
  g: "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0",
  b: "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0",
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

export default function GlassPill({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const id = `glass-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [bends, setBends] = useState(false)
  const [map, setMap] = useState("")

  useEffect(() => {
    // Chromium draws an SVG filter as a backdrop-filter; WebKit and Gecko
    // don't (iOS Chrome is WebKit, and says CriOS)
    setBends(/Chrome\//.test(navigator.userAgent))
  }, [])

  useIsoLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const w = Math.round(el.offsetWidth)
      const h = Math.round(el.offsetHeight)
      setSize((s) => (s && s.w === w && s.h === h ? s : { w, h }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // The lens, at twice the pill's size so it holds up on sharp screens
  useEffect(() => {
    if (!bends || !size || size.w === 0) return
    setMap(lensMap(size.w, size.h, BEVEL, 2))
  }, [bends, size])

  const lens = bends && size && map
  const channel = (c: keyof typeof CHANNEL, scale: number) => (
    <>
      <feDisplacementMap in="frost" in2="lens" scale={scale} xChannelSelector="R" yChannelSelector="G" result={`${c}-bent`} />
      <feColorMatrix in={`${c}-bent`} type="matrix" values={CHANNEL[c]} result={c} />
    </>
  )

  return (
    <span
      ref={ref}
      data-lens={lens ? "" : undefined}
      className={cn("glass-pill relative inline-flex items-center rounded-full", className)}
      style={lens ? ({ "--lens": `url(#${id}) brightness(0.6) saturate(1.9)` } as React.CSSProperties) : undefined}
    >
      {lens && (
        <svg aria-hidden="true" width="0" height="0" className="absolute">
          <filter id={id} x="0" y="0" width={size.w} height={size.h} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceGraphic" stdDeviation={FROST} result="frost" />
            <feImage href={map} x="0" y="0" width={size.w} height={size.h} preserveAspectRatio="none" result="lens" />
            {/* Red bends a touch more than green, and blue a touch less */}
            {channel("r", BEND * (1 + SPREAD))}
            {channel("g", BEND)}
            {channel("b", BEND * (1 - SPREAD))}
            <feBlend in="r" in2="g" mode="screen" result="rg" />
            <feBlend in="rg" in2="b" mode="screen" />
          </filter>
        </svg>
      )}
      {/* More light, for a hover to bring up (see .glass-wash) */}
      <span aria-hidden="true" className="glass-wash" />
      {children}
    </span>
  )
}
