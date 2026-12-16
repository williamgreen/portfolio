import Link from "next/link"
import { lastCommit } from "@/lib/commit"
import { Tip } from "./toolbar"

// The year, the commit the site was built from, and the colophon. (The
// mark is up by the name in the header.)
export default function SiteFooter() {
  const commit = lastCommit()
  return (
    <footer className="reveal mt-24 flex items-center whitespace-nowrap text-sm text-muted-foreground">
      <span>
        Will Green © {new Date().getFullYear()}
        {commit && (
          <>
            <span className="px-1.5">·</span>
            <a
              href={commit.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Last commit, ${commit.short}`}
              className="link-quiet group/tip relative tabular-nums"
            >
              {commit.short}
              <Tip label="Last commit" />
            </a>
          </>
        )}
        <span className="px-1.5">·</span>
        <Link href="/about" className="link-quiet">
          Colophon
        </Link>
      </span>
    </footer>
  )
}
