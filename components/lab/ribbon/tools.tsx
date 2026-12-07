"use client"

import type { Ref } from "react"
import { Check, Pencil, Trash2, Undo2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { INKS, type useDoodles } from "@/components/work/doodles"

type Doodles = ReturnType<typeof useDoodles>

// The look of the round buttons under the strip (Previous, Next, and the
// pens' Undo and Rub out). Their hover's grey is a layer of its own (see
// .rbn-hover in styles.ts).
export const roundButton = cn(
  "rbn-hover relative isolate flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground transition-opacity",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
)

// The pencil. Draw sweeps the cards off the table, so there's room to draw
// anywhere on it, with a finger too; Done deals them back. It's one button
// whose words change, so keyboard focus stays on it either way. On the
// narrowest phones only its icon fits beside the scrubber.
export function DrawToggle({
  drawing,
  onToggle,
  buttonRef,
}: {
  drawing: boolean
  onToggle: () => void
  buttonRef: Ref<HTMLButtonElement>
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onToggle}
      aria-label={drawing ? "Done drawing" : "Draw on the table"}
      className={cn(
        "relative isolate flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full border text-xs font-medium",
        "w-8 min-[375px]:w-auto min-[375px]:px-3",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        drawing
          ? "border-foreground bg-foreground text-background"
          : "rbn-hover border-border bg-background text-muted-foreground [@media(hover:hover)]:hover:text-foreground",
      )}
    >
      {drawing ? <Check aria-hidden="true" className="h-3.5 w-3.5" /> : <Pencil aria-hidden="true" className="h-3.5 w-3.5" />}
      <span className="hidden min-[375px]:inline">{drawing ? "Done" : "Draw"}</span>
    </button>
  )
}

// The inks, while drawing: they take the scrubber's place under the strip
export function Inks({ doodles }: { doodles: Doodles }) {
  return (
    <div role="group" aria-label="Pens" className="-ml-1.5 flex items-center">
      {INKS.map((ink) => (
        <button
          key={ink.id}
          type="button"
          onClick={() => doodles.setInk(ink.id)}
          // The plain one is the pencil; the rest are coloured pens
          aria-label={ink.color === null ? ink.label : `${ink.label} pen`}
          aria-pressed={doodles.ink === ink.id}
          className={cn(
            "rbn-hover relative isolate flex h-8 w-8 items-center justify-center rounded-full",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          )}
        >
          <span
            className={cn(
              "block h-3.5 w-3.5 rounded-full transition-transform motion-reduce:transition-none",
              ink.color === null && "bg-foreground",
              doodles.ink === ink.id ? "scale-110 ring-2 ring-foreground/20 ring-offset-1 ring-offset-background" : "scale-90",
            )}
            style={ink.color ? { backgroundColor: ink.color } : undefined}
          />
        </button>
      ))}
    </div>
  )
}

// Takes back the last line (or, once they're all gone, the last rub-out),
// and rubs the lot out. Each is only there when it has something to do.
export function Erasers({ doodles, className }: { doodles: Doodles; className?: string }) {
  if (!doodles.canUndo && doodles.count === 0) return null
  return (
    <div className={cn("items-center gap-2", className)}>
      {doodles.canUndo && (
        <button type="button" onClick={doodles.undo} aria-label="Undo" className={roundButton}>
          <Undo2 aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      )}
      {doodles.count > 0 && (
        <button type="button" onClick={doodles.clear} aria-label="Rub out the drawing" className={roundButton}>
          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}
