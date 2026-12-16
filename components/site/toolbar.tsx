"use client"

import { useEffect, useState } from "react"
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

// A small grey label above a button, once it's been pointed at a moment
function Tip({ label }: { label: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute bottom-full left-1/2 mb-2 -translate-x-1/2 translate-y-0.5 scale-95 whitespace-nowrap rounded-md bg-neutral-200 px-1.5 text-[10px] leading-4 text-neutral-600 opacity-0",
        "transition-[opacity,transform] duration-150 dark:bg-neutral-800 dark:text-neutral-400",
        "[@media(hover:hover)]:group-hover/tip:translate-y-0 [@media(hover:hover)]:group-hover/tip:scale-100 [@media(hover:hover)]:group-hover/tip:opacity-100 [@media(hover:hover)]:group-hover/tip:delay-300",
        "group-focus-visible/tip:translate-y-0 group-focus-visible/tip:scale-100 group-focus-visible/tip:opacity-100",
        // A little point, under the middle
        "after:absolute after:left-1/2 after:top-full after:-ml-1 after:border-4 after:border-transparent after:border-t-neutral-200 dark:after:border-t-neutral-800",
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

// Light or dark; it starts light
function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const dark = mounted && resolvedTheme === "dark"
  const label = dark ? "Light mode" : "Dark mode"
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={`Switch to ${label.toLowerCase()}`}
      className={cn(BUTTON, "group/tip", QUIET)}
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
    <div className={cn("flex items-center justify-between gap-4", className)}>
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
