"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Copy } from "lucide-react"
import { cn } from "@/lib/utils"

export const EMAIL = "williamanthonygreen@gmail.com"

// Copies the address, and says so for a moment
export default function CopyEmail({ className }: { className?: string }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <button
      type="button"
      aria-label={copied ? "Copied" : "Copy email address"}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        navigator.clipboard?.writeText(EMAIL).then(() => {
          setCopied(true)
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => setCopied(false), 1600)
        })
      }}
      className={cn(
        "group/copy relative inline-flex h-6 w-6 items-center justify-center rounded-md align-middle text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-neutral-800",
        className,
      )}
    >
      <Copy aria-hidden="true" className={cn("absolute h-3.5 w-3.5 transition-all duration-200", copied ? "scale-50 opacity-0" : "scale-100 opacity-100")} />
      <Check aria-hidden="true" className={cn("absolute h-3.5 w-3.5 text-foreground transition-all duration-200", copied ? "scale-100 opacity-100" : "scale-50 opacity-0")} />
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute bottom-full left-1/2 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-[12px] leading-none text-background transition-all duration-200",
          copied ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
        )}
      >
        Copied
      </span>
    </button>
  )
}
