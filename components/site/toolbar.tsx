"use client"

import { useEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTheme } from "next-themes"
import { Layers, LayoutGrid, Moon, Sun } from "lucide-react"
import { cn } from "@/lib/utils"

const BUTTON = cn(
  "relative flex h-6 w-6 items-center justify-center rounded-md transition-[color,transform] duration-150 active:scale-90",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
  "[&>svg]:h-4 [&>svg]:w-4",
)
const QUIET = "text-neutral-400 hover:text-neutral-600 dark:text-neutral-600 dark:hover:text-neutral-400"
const HERE = "text-foreground"

// A small grey label above a button (or anything in a group/tip) as soon as
// it's pointed at, styled after Charles Shin's (ch.sh): a soft grey pill
// 24px tall, the words small and medium weight, set a touch tight, and a
// little rounded diamond for its point, 12px clear of the icon or words it's
// for (8px off the button, whose icon is 4px in). How it
// comes and goes is in .tip
export function Tip({ label }: { label: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "tip pointer-events-none absolute bottom-full left-1/2 isolate mb-2 whitespace-nowrap rounded-md bg-neutral-200 px-1.5 text-[10px] font-medium leading-6 tracking-[-0.016em] text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400",
        // Its point: a 10px square with softened corners, turned to a
        // diamond, centred 2px up from the bottom edge so its lower half
        // shows under the middle, behind the words
        "after:absolute after:-bottom-[3px] after:left-1/2 after:-z-10 after:h-2.5 after:w-2.5 after:-translate-x-1/2 after:rotate-45 after:rounded-[2px] after:bg-neutral-200 dark:after:bg-neutral-800",
      )}
    >
      {label}
    </span>
  )
}

function NavLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  const here = usePathname() === href
  return (
    <Link href={href} aria-label={label} aria-current={here ? "page" : undefined} className={cn(BUTTON, "group/tip", here ? HERE : QUIET)}>
      {children}
      <Tip label={label} />
    </Link>
  )
}

// Light or dark; it starts light. Where the browser can, the new theme opens
// out in a circle from the switch, over the old one.
//
// While that plays, Chrome points the pointer at the page as a whole, and
// once it's done doesn't look again until the mouse moves: so the switch
// would lose its hover, its tip and its pointing cursor mid-click. It holds
// them itself instead (the cursor on the page as a whole), from the click
// until the mouse next moves after the circle, when the browser takes over
// again.
function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [held, setHeld] = useState(false)
  // What pressed it last: only a mouse is still over the button afterwards
  const pointer = useRef("")
  useEffect(() => setMounted(true), [])
  const dark = mounted && resolvedTheme === "dark"
  const label = dark ? "Light mode" : "Dark mode"

  const toggle = (e: React.MouseEvent<HTMLButtonElement>) => {
    const next = dark ? "light" : "dark"
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!document.startViewTransition || reduce) {
      setTheme(next)
      return
    }
    const box = e.currentTarget.getBoundingClientRect()
    const x = box.left + box.width / 2
    const y = box.top + box.height / 2
    // Far enough to reach the furthest corner
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const root = document.documentElement
    // Pointed at with a mouse, its hover, tooltip and cursor are held while
    // the circle opens, until the mouse next moves. A tap or a key leaves no
    // pointer on it, and no move would come to let them go
    const mouse = pointer.current === "mouse"
    if (mouse) {
      flushSync(() => setHeld(true))
      root.style.cursor = "pointer"
    }
    const turn = document.startViewTransition(() => {
      // next-themes sets the class in an effect; set it now, so the new
      // picture the circle opens on is already the new theme
      root.classList.toggle("dark", next === "dark")
      root.style.colorScheme = next
      flushSync(() => setTheme(next))
    })
    turn.finished.finally(() => {
      if (!mouse) return
      document.addEventListener(
        "pointermove",
        () => {
          setHeld(false)
          root.style.cursor = ""
        },
        { once: true },
      )
    })
    turn.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 560, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
      )
    })
  }

  return (
    <button
      type="button"
      onPointerDown={(e) => (pointer.current = e.pointerType)}
      onKeyDown={() => (pointer.current = "")}
      onClick={toggle}
      aria-label={`Switch to ${label.toLowerCase()}`}
      data-held={held ? "" : undefined}
      className={cn(BUTTON, "group/tip", QUIET, "data-[held]:text-neutral-600 dark:data-[held]:text-neutral-400")}
    >
      {dark ? <Sun strokeWidth={1.75} /> : <Moon strokeWidth={1.75} />}
      <Tip label={label} />
    </button>
  )
}

// The way round the site: my work, the tools I use, and light or dark; and,
// where there's room, where I am
export default function Toolbar({ place, className }: { place?: React.ReactNode; className?: string }) {
  return (
    // Over the fade at the top of the window, which the tooltips above
    // these would otherwise come up under
    <div className={cn("relative z-40 flex items-center justify-between gap-4", className)}>
      <nav aria-label="Site" className="-ml-1 flex items-center gap-2">
        <NavLink href="/" label="Work">
          <LayoutGrid strokeWidth={1.75} />
        </NavLink>
        <NavLink href="/stack" label="Stack">
          <Layers strokeWidth={1.75} />
        </NavLink>
        <ThemeToggle />
      </nav>
      {place}
    </div>
  )
}
