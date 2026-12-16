"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Copy } from "lucide-react"
import { cn } from "@/lib/utils"
import { EMAIL } from "@/lib/contact"
import { ROW, ROW_ICON } from "./row"

// The email line: clicking it copies the address. A copy mark waits where
// the other lines have their arrow, and turns to a tick once it's copied
export default function CopyEmailRow({ tile }: { tile: React.ReactNode }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <button
      type="button"
      aria-label={copied ? "Email address copied" : `Copy email address, ${EMAIL}`}
      onClick={() =>
        navigator.clipboard?.writeText(EMAIL).then(() => {
          setCopied(true)
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => setCopied(false), 1600)
        })
      }
      className={ROW}
    >
      {tile}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium leading-5 text-foreground">{EMAIL}</span>
        <span className="relative block h-5 leading-5 text-muted-foreground">
          <span className={cn("absolute inset-0 transition-opacity duration-200", copied ? "opacity-0" : "opacity-100")}>Email</span>
          <span className={cn("absolute inset-0 text-foreground transition-opacity duration-200", copied ? "opacity-100" : "opacity-0")}>
            Copied to clipboard
          </span>
        </span>
      </span>
      {/* Where the other lines have their arrow: what a click does */}
      <span className="relative h-3.5 w-3.5 shrink-0">
        <Copy aria-hidden="true" className={cn(ROW_ICON, "absolute inset-0", copied && "!opacity-0 scale-50")} />
        <Check aria-hidden="true" className={cn(ROW_ICON, "absolute inset-0 text-foreground", copied ? "!opacity-100" : "!opacity-0 scale-50")} />
      </span>
    </button>
  )
}
