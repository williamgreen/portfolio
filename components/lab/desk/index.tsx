"use client"

import type { CardItem } from "@/components/work/card-face"

// Placeholder until this idea is built
export default function DeskConcept({ items }: { items: CardItem[] }) {
  return (
    <div className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
      DeskConcept: {items.length} pieces of work
    </div>
  )
}
