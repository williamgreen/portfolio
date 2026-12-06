import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { CONCEPTS } from "@/components/lab/concepts"

export const metadata: Metadata = {
  title: "Lab",
  robots: { index: false },
}

// Every idea for the homepage's work section, to try side by side
export default function LabPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-2xl px-6 py-12">
        <h1 className="font-medium">Lab</h1>
        <p className="mt-1 text-muted-foreground">
          Ideas for the work section on the homepage. Each one sits in the real page, so you can try it in place.
        </p>
        <ul className="mt-10 divide-y divide-border border-y border-border">
          {CONCEPTS.map((c) => (
            <li key={c.id}>
              <Link href={`${c.href}#work`} className="group flex items-start justify-between gap-6 py-5">
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{c.blurb}</p>
                </div>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
