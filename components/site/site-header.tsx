import Link from "next/link"
import Toolbar from "./toolbar"
import { Dot } from "./diamond"

const NAME = "Will Green"

// The name and what I do, with my mark 8px before the name, as tall as its
// capitals and sat on its baseline: hung in the margin, out of line with the
// rest, where there's room for it, and above the name on a phone, in the
// room its header leaves for it (NAME_ROOM), so what's beside the name
// lines up with the name and what I do, not the mark. Pointing at the name
// flashes the mark (see .dot-flash)
export const NAME_ROOM = "pt-[22px] sm:pt-0"

export function Name() {
  return (
    <div>
      {/* Only the name links home */}
      <Link
        href="/"
        className="mark-flash relative -m-1 block w-fit rounded-md p-1 text-sm font-semibold leading-5 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {/* On a phone, where the margin's too narrow to hang it in, it sits
            above the name, in line with the content, 8px above the link's
            4px padding. Wider, it hangs: the link's 4px padding, then 4.8px
            down the line to the top of the capitals (Inter at 14px on a 20px
            line) */}
        <Dot className="absolute bottom-[calc(100%+8px)] left-1 h-[0.727em] w-[0.727em] sm:bottom-auto sm:left-auto sm:right-[calc(100%+4px)] sm:top-[8.8px]" />
        {NAME}
      </Link>
      <p className="leading-5 text-muted-foreground">Design Engineer</p>
    </div>
  )
}

// Every page but the home page: the name, with the buttons on the right of
// the column
export default function SiteHeader() {
  return (
    <header className={`reveal flex items-center justify-between gap-6 ${NAME_ROOM}`}>
      <Name />
      <Toolbar />
    </header>
  )
}
