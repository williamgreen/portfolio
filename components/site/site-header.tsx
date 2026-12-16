import Link from "next/link"
import Toolbar from "./toolbar"
import { Dot } from "./site-footer"

const NAME = "Will Green"

// The mark and name, then what I do. Pointing at either flashes the mark
// through bright colours, as in the footer (see .dot-flash)
export function Name() {
  return (
    <div>
      {/* Only the name links home */}
      <Link
        href="/"
        className="mark-flash -m-1 flex w-fit items-center gap-2 rounded-md p-1 text-sm font-semibold leading-5 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Dot className="h-2.5 w-2.5" />
        {NAME}
      </Link>
      {/* Under the name, past the mark */}
      <p className="pl-[18px] leading-5 text-muted-foreground">Designer</p>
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
