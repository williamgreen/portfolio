import Link from "next/link"
import { lastCommit } from "@/lib/commit"
import { Tip } from "./toolbar"

const NAME = "Will Green"

// The year, the commit the site was built from, and the colophon. (The
// mark is up by the name in the header.) Pointed at, each letter of the
// name flashes through bright colours on its own (see .name-flash)
export default function SiteFooter() {
  const commit = lastCommit()
  return (
    <footer className="reveal mt-24 flex items-center whitespace-nowrap text-sm text-muted-foreground">
      <span>
        <span className="name-flash">
          <span className="sr-only">{NAME}</span>
          {[...NAME].map((c, i) => (
            <span key={i} aria-hidden="true" style={{ "--i": i } as React.CSSProperties}>
              {c}
            </span>
          ))}
        </span>{" "}
        © {new Date().getFullYear()}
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
