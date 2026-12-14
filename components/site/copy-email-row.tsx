"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Copy } from "lucide-react"
import { cn } from "@/lib/utils"
import { EMAIL } from "./copy-email"
import { ROW } from "./row"

// The email line: clicking it copies the address, and the copy mark beside
// the address says so before and after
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
        <span className="flex items-center gap-1.5 font-medium leading-5 text-foreground">
          <span className="truncate">{EMAIL}</span>
          <span className="relative h-3.5 w-3.5 shrink-0 text-neutral-400 transition-colors group-hover:text-foreground">
            <Copy aria-hidden="true" className={cn("absolute inset-0 h-3.5 w-3.5 transition-all duration-200", copied ? "scale-50 opacity-0" : "scale-100 opacity-100")} />
            <Check aria-hidden="true" className={cn("absolute inset-0 h-3.5 w-3.5 transition-all duration-200", copied ? "scale-100 opacity-100" : "scale-50 opacity-0")} />
          </span>
        </span>
        <span className="relative block h-5 leading-5 text-muted-foreground">
          <span className={cn("absolute inset-0 transition-opacity duration-200", copied ? "opacity-0" : "opacity-100")}>Email</span>
          <span className={cn("absolute inset-0 text-foreground transition-opacity duration-200", copied ? "opacity-100" : "opacity-0")}>
            Copied to clipboard
          </span>
        </span>
      </span>
    </button>
  )
}
