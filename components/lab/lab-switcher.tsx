import Link from "next/link"
import { cn } from "@/lib/utils"
import { CONCEPTS, type ConceptId } from "./concepts"

// A bar across the top of each lab page for hopping between the ideas. Each
// link goes straight to the work section.
//
// It stays at the top as you scroll from sm up. On a phone it scrolls away
// with the page: its blurb wraps to two lines there, and stuck to the top it
// would cover a fifth of the screen, the work table's tools included.
//
// The links don't prefetch: each idea brings its own styles, and fetched
// ahead of time for a page you may never open, the browser warns that they
// were loaded and not used.
export default function LabSwitcher({ current }: { current: ConceptId }) {
  const concept = CONCEPTS.find((c) => c.id === current)
  return (
    <div className="relative z-50 border-b border-border bg-background sm:sticky sm:top-0">
      <div className="mx-auto max-w-2xl px-6 py-3">
        <div className="flex items-center gap-3">
          <Link href="/lab" prefetch={false} className="text-sm font-medium">
            Lab
          </Link>
          <nav aria-label="Ideas" className="-my-1 flex gap-1 overflow-x-auto">
            {CONCEPTS.map((c) => (
              <Link
                key={c.id}
                href={`${c.href}#work`}
                prefetch={false}
                aria-current={c.id === current ? "page" : undefined}
                className={cn(
                  "shrink-0 rounded-full px-3 py-1 text-sm transition-colors",
                  c.id === current
                    ? "bg-foreground text-background"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {c.name}
              </Link>
            ))}
          </nav>
        </div>
        {concept && <p className="mt-2 text-xs text-muted-foreground">{concept.blurb}</p>}
      </div>
    </div>
  )
}
