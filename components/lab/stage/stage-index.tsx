"use client"

import { memo, useEffect, useRef, useState, type MutableRefObject } from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"
import type { CardItem } from "@/components/work/card-face"
import { cardAction, kindLabel } from "@/components/work/card-action"
import StageCardFace from "./stage-card"
import styles from "./stage.module.css"

// How long a mouse has to rest on a row before the stage changes, so sweeping
// across the list on the way somewhere else doesn't set every row off
const HOVER_MS = 70

export const pad = (n: number) => String(n).padStart(2, "0")

type Intent = { timer: number; row: number }

// What a row's own button says to a screen reader
function actionName(item: CardItem) {
  if (item.kind === "icons") return `Download ${item.company}${item.price ? `, ${item.price.toLowerCase()}` : ""}`
  if (item.kind === "app") return `Visit the ${item.company} site`
  return `Read the ${item.company} case study`
}

// A tiny copy of the piece's card. It's drawn at a normal card size and scaled
// down, so its shadows and corners shrink with it rather than swamping it.
// Memoised: a row whose marking changes as the stage moves on doesn't need its
// whole card drawn again.
const Thumb = memo(function Thumb({ item }: { item: CardItem }) {
  return (
    <span
      aria-hidden="true"
      className="relative block h-[30px] w-6 shrink-0 rounded-[1.5px] shadow-[0_0_0_1px_rgb(0_0_0/0.06)] dark:shadow-none"
    >
      <span className="absolute left-0 top-0 block w-40 origin-top-left scale-[0.15]">
        <StageCardFace item={item} playing={false} sizes="24px" />
      </span>
    </span>
  )
})

// One row. Memoised, so the stage moving on renders again only the two rows
// whose marking changes, not every row.
const Row = memo(function Row({
  item,
  index,
  onStage,
  appeared,
  onShow,
  onTap,
  onGo,
  intent,
  pointerType,
}: {
  item: CardItem
  index: number
  onStage: boolean
  appeared: boolean
  onShow: (index: number) => void
  onTap: (index: number) => void
  onGo: (index: number) => void
  // The list's one hover timer and the row it's for, and what last pressed a row
  intent: MutableRefObject<Intent>
  pointerType: MutableRefObject<string>
}) {
  const action = cardAction(item)
  const Icon = action.Icon
  const free = item.kind === "icons" && item.price
  const external = action.external ? { target: "_blank", rel: "noopener noreferrer" } : {}
  return (
    <li
      className={cn(
        // The row runs out to the marker's edges, and keyboard focus rings
        // the whole of it, so the ring and the marker are the same shape
        "-mx-2 flex h-10 items-center rounded-lg px-2 has-[a[data-row]:focus-visible]:ring-2 has-[a[data-row]:focus-visible]:ring-ring",
        appeared ? styles.rowIn : "opacity-0 motion-reduce:opacity-100",
      )}
      style={appeared ? { animationDelay: `${index * 45}ms` } : undefined}
    >
      <Link
        href={action.href}
        {...external}
        data-row
        draggable={false}
        aria-current={onStage ? "true" : undefined}
        onPointerDown={(e) => (pointerType.current = e.pointerType)}
        // A move, not an enter: the browser also says the mouse has entered a
        // row when the page moves under a still mouse (a wheel scroll, or the
        // page put back where it was on coming back to it), and that isn't
        // someone choosing a row
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse" || intent.current.row === index) return
          intent.current.row = index
          window.clearTimeout(intent.current.timer)
          intent.current.timer = window.setTimeout(() => onShow(index), HOVER_MS)
        }}
        onPointerLeave={() => {
          window.clearTimeout(intent.current.timer)
          intent.current.row = -1
        }}
        onFocus={(e) => {
          // Keyboard focus shows the piece, like a mouse resting on it
          if (e.currentTarget.matches(":focus-visible")) onShow(index)
        }}
        onClick={(e) => {
          // A tap shows the piece rather than leaving the page; the button at
          // the end of the row is for going straight there
          const touch = pointerType.current === "touch" || pointerType.current === "pen"
          pointerType.current = ""
          if (!touch) return onGo(index)
          e.preventDefault()
          onTap(index)
        }}
        className="flex h-full min-w-0 flex-1 items-center gap-3 outline-none [-webkit-tap-highlight-color:transparent]"
      >
        {/* The same number as the stage's counter. On a phone the row needs
            the room for the name. */}
        <span
          className={cn(
            "hidden w-5 shrink-0 text-xs tabular-nums sm:block",
            onStage ? "text-foreground" : "text-muted-foreground",
          )}
        >
          {pad(index + 1)}
        </span>
        <Thumb item={item} />
        <span className="truncate text-sm text-foreground">{item.company}</span>
        <span aria-hidden="true" className="min-w-3 flex-1 border-b border-dotted border-muted-foreground/30" />
        <span className="flex shrink-0 items-center gap-2 text-sm text-muted-foreground">
          {/* Near-black on the green, like the Download button: white on it
              is too faint to read */}
          {free && (
            <span className="rounded-full bg-[#34C759] px-1.5 py-[3px] text-[11px] font-medium leading-none text-neutral-950">
              {item.price}
            </span>
          )}
          {/* On the narrowest phones the kind gives way to the name (the
              row's button still shows where it goes, and an icon pack's Free
              says it's a download) */}
          {item.year ? (
            <span>
              <span className="hidden min-[360px]:inline">{kindLabel(item)} · </span>
              {item.year}
            </span>
          ) : (
            <span className={cn("hidden", free ? "min-[375px]:inline" : "min-[360px]:inline")}>
              {kindLabel(item)}
            </span>
          )}
        </span>
      </Link>
      {/* Straight there: out of the tab order, since the row itself goes there
          for a keyboard. Filled with the page's colour so it still reads as a
          button on the marked row (in dark mode the marker and the border are
          the same grey). */}
      <Link
        href={action.href}
        {...external}
        tabIndex={-1}
        draggable={false}
        aria-label={actionName(item)}
        onClick={() => onGo(index)}
        className={cn(
          "relative ml-3 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-colors [-webkit-tap-highlight-color:transparent]",
          // A bigger target than it looks for a thumb, 44px across (measured
          // from inside the 1px border, so 9px out makes 8px beyond the edge)
          "before:absolute before:-inset-[9px] before:content-['']",
          // Fills in under a mouse only: a tap would leave it filled
          free
            ? "[@media(hover:hover)]:hover:border-[#34C759] [@media(hover:hover)]:hover:bg-[#34C759] [@media(hover:hover)]:hover:text-neutral-950"
            : "[@media(hover:hover)]:hover:border-foreground [@media(hover:hover)]:hover:bg-foreground [@media(hover:hover)]:hover:text-background",
        )}
      >
        <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      </Link>
    </li>
  )
})

// Everything on one page, like a book's contents, in the dotted-leader style of
// the list further down the homepage. The row on the stage is marked by a
// highlight that slides from row to row. A mouse resting on a row (or keyboard
// focus) shows that piece on the stage, and clicking goes to it; a tap shows
// it, and the small button at the end of each row goes straight there. Beside
// the stage on a wide screen, it's a sheet of paper lying on the table.
const StageIndex = memo(function StageIndex({
  items,
  current,
  onShow,
  onTap,
  onGo,
  className,
}: {
  items: CardItem[]
  current: number
  // A mouse or keyboard focus resting on a row, a tap on a row, and a click
  // on a row (or its button) going to the piece
  onShow: (index: number) => void
  onTap: (index: number) => void
  onGo: (index: number) => void
  className?: string
}) {
  const listRef = useRef<HTMLDivElement>(null)
  const pointerType = useRef("")
  const intent = useRef<Intent>({ timer: 0, row: -1 })
  const [appeared, setAppeared] = useState(false)

  // The rows fade up the first time the list comes into view
  useEffect(() => {
    const list = listRef.current
    if (!list) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        setAppeared(true)
        io.disconnect()
      },
      { threshold: 0.2 },
    )
    io.observe(list)
    return () => io.disconnect()
  }, [])

  useEffect(() => () => window.clearTimeout(intent.current.timer), [])

  return (
    <div
      ref={listRef}
      data-hold
      className={cn(
        "lg:rounded-xl lg:border lg:border-border lg:bg-background lg:px-4 lg:py-2 lg:shadow-[0_1px_2px_rgb(0_0_0/0.05)]",
        className,
      )}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse") return
        window.clearTimeout(intent.current.timer)
        intent.current.row = -1
      }}
    >
      <div className="relative">
        {/* The marker on the row that's on the stage. One element that
            slides, rather than each row changing colour, so it's a
            transform. */}
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute -inset-x-2 top-0 h-10 rounded-lg bg-muted transition-transform duration-500 [transition-timing-function:cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none",
            appeared ? styles.markerIn : "opacity-0 motion-reduce:opacity-100",
          )}
          style={{ transform: `translate3d(0,${current * 100}%,0)` }}
        />
        <ol aria-label="All work" className="relative">
          {items.map((item, i) => (
            <Row
              key={item.slug}
              item={item}
              index={i}
              onStage={i === current}
              appeared={appeared}
              onShow={onShow}
              onTap={onTap}
              onGo={onGo}
              intent={intent}
              pointerType={pointerType}
            />
          ))}
        </ol>
      </div>
    </div>
  )
})

export default StageIndex
