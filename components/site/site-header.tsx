import Link from "next/link"
import Toolbar from "./toolbar"

// The name and what I do
export function Name() {
  return (
    <div>
      {/* Only the name links home */}
      <Link
        href="/"
        className="-m-1 block w-fit rounded-md p-1 text-base font-medium leading-6 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Will Green
      </Link>
      <p className="leading-5 text-muted-foreground">Designer</p>
    </div>
  )
}

// Every page but the home page: the name, with the buttons on the right of
// the column
export default function SiteHeader() {
  return (
    <header className="reveal flex items-center justify-between gap-6">
      <Name />
      <Toolbar clock={false} className="-mr-1.5" />
    </header>
  )
}
