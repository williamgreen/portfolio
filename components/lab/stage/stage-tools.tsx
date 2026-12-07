"use client"

import { memo } from "react"
import { Pencil, Trash2, Undo2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { INKS, type useDoodles } from "@/components/work/doodles"

type Doodles = ReturnType<typeof useDoodles>

const tool =
  "flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors [@media(hover:hover)]:hover:bg-muted [@media(hover:hover)]:hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"

// The pens for the table, under the stage. A mouse or a pen draws on any bare
// part of the table (a finger on it scrolls the page); these pick the ink, and
// take a line back or rub the lot out. They're only there on a screen wide
// enough to have table to draw on, and only where something can draw, or once
// there's a drawing to remove.
function StageTools({ doodles }: { doodles: Doodles }) {
  const drawn = doodles.count > 0 || doodles.canUndo
  return (
    <div
      data-hold
      className={cn(
        "w-fit items-center gap-0.5 rounded-full border border-border bg-background p-1",
        drawn ? "hidden sm:flex" : "hidden sm:[@media(hover:hover)_and_(pointer:fine)]:flex",
      )}
    >
      {/* The hint and the inks are for a mouse or a pen only */}
      <p className="hidden items-center gap-1.5 pl-2 pr-1.5 text-xs text-muted-foreground [@media(hover:hover)_and_(pointer:fine)]:flex">
        <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
        Draw on the table
      </p>
      <div className="hidden items-center [@media(hover:hover)_and_(pointer:fine)]:flex">
        {INKS.map((ink) => (
          <button
            key={ink.id}
            type="button"
            onClick={() => doodles.setInk(ink.id)}
            aria-label={`${ink.label} pen`}
            aria-pressed={doodles.ink === ink.id}
            className={tool}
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
      {doodles.canUndo && (
        <button type="button" onClick={doodles.undo} aria-label="Undo" className={tool}>
          <Undo2 aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      )}
      {/* Rubs out everything at once; undo brings it back */}
      {doodles.count > 0 && (
        <button type="button" onClick={doodles.clear} aria-label="Rub out the drawing" className={tool}>
          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  )
}

// What the pens use from the drawing. The hook hands back a new object every
// time the stage renders, though nothing in it has changed, so the pens
// compare what's in it instead, and render again only when one of these does.
const USED = ["count", "canUndo", "ink", "setInk", "undo", "clear"] as const

export default memo(StageTools, (a, b) => USED.every((k) => a.doodles[k] === b.doodles[k]))
