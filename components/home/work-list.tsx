"use client"

import { useEffect, useRef, useState } from "react"
import CoverArt, { type ArtItem } from "@/components/work/cover-art"
import { Row, Tile } from "@/components/site/row"
import { WORK_GLYPHS } from "@/components/site/glyphs"
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion"
import { cn } from "@/lib/utils"

// Where a project leads: a case study to its page here, an app to its own
// site
const workHref = (item: ArtItem) =>
  item.kind === "case-study" || !item.externalLink ? `/work/${item.slug}` : item.externalLink

// With a pointer, the project you point at shows in a card to the right of
// the list, level with its line
const HOVER_QUERY = "(hover: hover) and (min-width: 1024px)"
// The card's width, at most, and its gap from the list
const CARD_MAX = 380
const CARD_MIN = 260
const GAP = 56
// Without a pointer, the projects show above the list, one at a time
const TURN_MS = 4500

function useMedia(query: string) {
  const [match, setMatch] = useState(false)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const update = () => setMatch(mq.matches)
    update()
    mq.addEventListener("change", update)
    return () => mq.removeEventListener("change", update)
  }, [query])
  return match
}

// Every project stacked, the one showing on top; only that one plays
function Stack({ items, active, playing }: { items: ArtItem[]; active: number; playing: boolean }) {
  return (
    <div className="relative">
      <div className="aspect-square" />
      {items.map((it, i) => (
        <div
          key={it.slug}
          className={cn(
            "absolute inset-0 transition-opacity ease-out",
            i === active ? "opacity-100 duration-300" : "opacity-0 duration-200",
          )}
        >
          <CoverArt item={it} playing={playing && i === active} />
        </div>
      ))}
    </div>
  )
}

type Spot = { top: number; width: number }

export default function WorkList({ items }: { items: ArtItem[] }) {
  const reduced = usePrefersReducedMotion()
  const hover = useMedia(HOVER_QUERY)
  const listRef = useRef<HTMLDivElement>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const [last, setLast] = useState(0)
  // Where the card sits: centred on the line pointed at
  const [spot, setSpot] = useState<Spot | null>(null)
  // Whether it was already showing: then it slides to the next line,
  // otherwise it appears there
  const [sliding, setSliding] = useState(false)

  const point = (i: number, row: HTMLElement) => {
    const list = listRef.current
    if (!list) return
    const room = window.innerWidth - list.getBoundingClientRect().right - GAP - 32
    const width = Math.min(CARD_MAX, room)
    if (width < CARD_MIN) return
    setSliding(hovered !== null)
    setSpot({ top: row.offsetTop + row.offsetHeight / 2 - width / 2, width })
    setHovered(i)
    setLast(i)
  }

  return (
    <div ref={listRef} className="relative" onPointerLeave={() => setHovered(null)}>
      {!hover && <InlinePreview items={items} reduced={reduced} />}

      {items.map((item, i) => {
        const Glyph = WORK_GLYPHS[item.slug]
        return (
          <Row
            key={item.slug}
            href={workHref(item)}
            title={item.title}
            detail={item.subtitle.replace(/\.$/, "")}
            tile={<Tile>{Glyph ? <Glyph /> : <span className="text-[13px] font-medium">{item.title[0]}</span>}</Tile>}
            onPointerEnter={(e) => e.pointerType === "mouse" && hover && point(i, e.currentTarget)}
            onFocus={(e) => hover && point(i, e.currentTarget)}
            onBlur={() => setHovered(null)}
          />
        )
      })}

      {hover && spot && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-20"
          style={{
            left: `calc(100% + ${GAP}px)`,
            top: 0,
            width: spot.width,
            transform: `translate3d(0, ${spot.top}px, 0)`,
            transition: sliding ? "transform 380ms cubic-bezier(0.22, 1, 0.36, 1)" : undefined,
          }}
        >
          <div
            className={cn(
              "origin-left rounded-[10px] shadow-[0_1px_2px_rgb(0_0_0/0.04),0_18px_40px_-18px_rgb(0_0_0/0.25)] transition-[opacity,transform] ease-out",
              hovered !== null ? "scale-100 opacity-100 duration-300" : "scale-[0.97] opacity-0 duration-200",
            )}
          >
            <Stack items={items} active={hovered ?? last} playing={!reduced && hovered !== null} />
          </div>
        </div>
      )}
    </div>
  )
}

// Phones and tablets: the projects above the list, one at a time, and only
// while it's on screen
function InlinePreview({ items, reduced }: { items: ArtItem[]; reduced: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [onScreen, setOnScreen] = useState(false)
  const [active, setActive] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.4 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!onScreen || reduced || items.length < 2) return
    const t = window.setTimeout(() => setActive((k) => (k + 1) % items.length), TURN_MS)
    return () => window.clearTimeout(t)
  }, [active, onScreen, reduced, items.length])

  return (
    <div ref={ref} className="mb-2 px-1.5 pt-1">
      <Stack items={items} active={active} playing={onScreen && !reduced} />
      <div className="mt-2 flex items-center justify-between gap-3 text-[13px]">
        <p className="min-w-0 truncate font-medium text-foreground" aria-live="polite">
          {items[active]?.title}
        </p>
        <div className="-mr-1.5 flex shrink-0">
          {items.map((it, i) => (
            <button
              key={it.slug}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show ${it.title}`}
              aria-current={i === active}
              className="p-1.5"
            >
              <span
                className={cn(
                  "block h-1.5 rounded-full transition-all duration-300",
                  i === active ? "w-4 bg-foreground" : "w-1.5 bg-neutral-300 dark:bg-neutral-700",
                )}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
