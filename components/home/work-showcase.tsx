"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import Link from "next/link"
import WorkArt, { type ArtItem } from "@/components/work/work-art"
import { Row } from "@/components/site/row"
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion"
import { cn } from "@/lib/utils"

// How long each piece of work is shown before the next, when nothing is
// pointed at
const TURN_MS = 5000

// Where a piece of work leads: a case study to its page here, an app to its
// own site
export const workHref = (item: ArtItem) =>
  item.kind === "case-study" || !item.externalLink ? `/work/${item.slug}` : item.externalLink

const isExternal = (href: string) => /^https?:/.test(href)

type Showcase = {
  items: ArtItem[]
  active: number
  // Point at one (or let go, with null): it shows until let go
  hold: (i: number | null) => void
  // Go to one, and carry on from there
  pick: (i: number) => void
}

const ShowcaseContext = createContext<Showcase | null>(null)

function useShowcase() {
  const showcase = useContext(ShowcaseContext)
  if (!showcase) throw new Error("Inside a WorkShowcase only")
  return showcase
}

// The work, shown one piece at a time in a preview, taking turns. Pointing at
// one in the list (or at the preview) holds it there.
export function WorkShowcase({ items, children }: { items: ArtItem[]; children: React.ReactNode }) {
  const reduced = usePrefersReducedMotion()
  const [turn, setTurn] = useState(0)
  const [held, setHeld] = useState<number | null>(null)
  const [pageShown, setPageShown] = useState(true)

  useEffect(() => {
    const update = () => setPageShown(!document.hidden)
    document.addEventListener("visibilitychange", update)
    return () => document.removeEventListener("visibilitychange", update)
  }, [])

  // The next turn, timed afresh from each change
  useEffect(() => {
    if (held !== null || reduced || !pageShown || items.length < 2) return
    const t = window.setTimeout(() => setTurn((k) => (k + 1) % items.length), TURN_MS)
    return () => window.clearTimeout(t)
  }, [turn, held, reduced, pageShown, items.length])

  const hold = useCallback((i: number | null) => {
    setHeld(i)
    if (i !== null) setTurn(i)
  }, [])

  return (
    <ShowcaseContext.Provider value={{ items, active: held ?? turn, hold, pick: setTurn }}>
      {children}
    </ShowcaseContext.Provider>
  )
}

// The preview: the piece of work showing, playing, with its name beneath and
// a dot for each piece. Only plays while it's on screen.
export function WorkPreview({ className }: { className?: string }) {
  const { items, active, hold, pick } = useShowcase()
  const reduced = usePrefersReducedMotion()
  const ref = useRef<HTMLAnchorElement>(null)
  const [onScreen, setOnScreen] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const item = items[active]
  if (!item) return null
  const href = workHref(item)

  return (
    <div className={className}>
      <Link
        ref={ref}
        href={href}
        {...(isExternal(href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        aria-label={`${item.title}. ${item.subtitle}`}
        onPointerEnter={(e) => e.pointerType === "mouse" && hold(active)}
        onPointerLeave={() => hold(null)}
        className="relative block rounded-[5.2cqw] [container-type:inline-size] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4"
      >
        <div className="aspect-[4/3]" />
        {items.map((it, i) => (
          <div
            key={it.slug}
            aria-hidden={i !== active}
            className={cn(
              "absolute inset-0 transition-opacity duration-500 ease-out",
              i === active ? "opacity-100" : "opacity-0",
            )}
          >
            <WorkArt item={it} playing={!reduced && onScreen && i === active} width={736} priority={i === 0} />
          </div>
        ))}
      </Link>
      <div className="mt-3 flex items-center justify-between gap-4 text-[13px]">
        <p className="min-w-0 truncate" aria-live="polite">
          <span className="font-medium text-foreground">{item.title}</span>
          <span className="pl-2 text-muted-foreground">{item.subtitle.replace(/\.$/, "")}</span>
        </p>
        <div className="flex shrink-0 items-center">
          {items.map((it, i) => (
            <button
              key={it.slug}
              type="button"
              onClick={() => pick(i)}
              aria-label={`Show ${it.title}`}
              aria-current={i === active}
              className="group/dot p-1"
            >
              <span
                className={cn(
                  "block h-1.5 w-1.5 rounded-full transition-colors duration-300",
                  i === active ? "bg-foreground" : "bg-neutral-300 group-hover/dot:bg-neutral-400 dark:bg-neutral-700",
                )}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// The list of work. Pointing at a line shows that piece in the preview.
export function WorkRows() {
  const { items, hold } = useShowcase()
  return (
    <>
      {items.map((item, i) => (
        <Row
          key={item.slug}
          href={workHref(item)}
          title={item.title}
          detail={item.subtitle.replace(/\.$/, "")}
          trailing={<span className="shrink-0 text-[13px] tabular-nums text-muted-foreground">{item.year}</span>}
          onPointerEnter={(e) => e.pointerType === "mouse" && hold(i)}
          onPointerLeave={() => hold(null)}
          onFocus={() => hold(i)}
          onBlur={() => hold(null)}
        />
      ))}
    </>
  )
}
