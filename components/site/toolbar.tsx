"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useTheme } from "next-themes"
import { Layers, Moon, Sun } from "lucide-react"
import { cn } from "@/lib/utils"

const BUTTON = cn(
  "flex h-8 w-8 items-center justify-center rounded-[9px] text-muted-foreground transition-[background-color,color,transform] duration-150",
  "hover:bg-neutral-100 hover:text-foreground active:scale-95 dark:hover:bg-neutral-900",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
  "[&>svg]:h-4 [&>svg]:w-4",
)

// Light or dark; it starts as the visitor's system has it
function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const dark = mounted && resolvedTheme === "dark"
  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      className={BUTTON}
    >
      {dark ? <Sun strokeWidth={1.75} /> : <Moon strokeWidth={1.75} />}
    </button>
  )
}

// The time where I am
function Clock() {
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    setNow(new Date())
    const t = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(t)
  }, [])
  const time = now
    ? now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/London" })
    : "--:--:--"
  return (
    <span className="text-sm tabular-nums text-muted-foreground" title="The time in Bristol" suppressHydrationWarning>
      <span className="sr-only">In Bristol it&apos;s </span>
      {time}
    </span>
  )
}

// A few quiet controls: dark mode, the tools I use, and the time here
export default function Toolbar({ clock = true, className }: { clock?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-4", className)}>
      <div className="-ml-1.5 flex items-center gap-0.5">
        <ThemeToggle />
        <Link href="/stack" aria-label="My stack: the tools I use" title="Stack" className={BUTTON}>
          <Layers strokeWidth={1.75} />
        </Link>
      </div>
      {clock && <Clock />}
    </div>
  )
}
