import Link from "next/link"
import { lastCommit } from "@/lib/commit"
import { Diamond } from "./diamond"

// My mark, as on my avatar. Pointed at, it flashes through bright colours
// (see .dot-flash).
export function Dot({ className = "" }: { className?: string }) {
  return <Diamond className={`dot-flash text-foreground ${className}`} />
}

// The mark, the year, the colophon, and the commit the site was built from
export default function SiteFooter() {
  const commit = lastCommit()
  return (
    <footer className="reveal mt-24 flex items-center gap-2.5 whitespace-nowrap text-sm text-muted-foreground">
      <Dot className="h-3 w-3" />
      <span>
        Will Green © {new Date().getFullYear()}
        <span className="px-1.5">·</span>
        <Link href="/about" className="link-quiet">
          Colophon
        </Link>
        {commit && (
          <>
            <span className="px-1.5">·</span>
            <a
              href={commit.href}
              target="_blank"
              rel="noopener noreferrer"
              title="The commit this version of the site was built from"
              className="link-quiet tabular-nums"
            >
              {commit.short}
            </a>
          </>
        )}
      </span>
    </footer>
  )
}
