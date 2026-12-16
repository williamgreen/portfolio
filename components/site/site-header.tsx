import Link from "next/link"
import Toolbar from "./toolbar"

const NAME = "Will Green"

// The name and what I do. Pointed at, each letter of the name flashes
// through bright colours on its own (see .name-flash), like the footer's mark
export function Name() {
  return (
    <div>
      {/* Only the name links home */}
      <Link
        href="/"
        aria-label={NAME}
        className="name-flash -m-1 block w-fit rounded-md p-1 text-sm font-semibold leading-5 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {[...NAME].map((c, i) => (
          <span key={i} aria-hidden="true" style={{ "--i": i } as React.CSSProperties}>
            {c}
          </span>
        ))}
      </Link>
      {/* Pointed at, it draws itself out: three more r's, one after another */}
      <p className="rrr w-fit cursor-default leading-5 text-muted-foreground">
        Designer
        <span aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} style={{ "--i": i } as React.CSSProperties}>
              r
            </span>
          ))}
        </span>
      </p>
    </div>
  )
}

// Every page but the home page: the name, with the buttons on the right of
// the column
export default function SiteHeader() {
  return (
    <header className="reveal flex items-center justify-between gap-6">
      <Name />
      <Toolbar />
    </header>
  )
}
