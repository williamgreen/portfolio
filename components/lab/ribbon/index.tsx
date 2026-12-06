"use client"

import type { CardItem } from "@/components/work/card-face"

// Placeholder until this idea is built
export default function RibbonConcept({ items }: { items: CardItem[] }) {
  return (
    <div className="rounded-xl border border-dashed border-border p-6 text-sm text-muted-foreground">
      RibbonConcept: {items.length} pieces of work
    </div>
  )
}
