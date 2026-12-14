import Link from "next/link"
import LocalTime from "./local-time"

// Every page's header: the name, what I do, and the time where I am
export default function SiteHeader() {
  return (
    <header className="reveal flex items-start justify-between gap-6">
      <Link href="/" className="group -m-1 rounded-md p-1">
        <p className="font-medium text-foreground">Will Green</p>
        <p className="text-muted-foreground transition-colors group-hover:text-foreground/70">
          Software Designer
        </p>
      </Link>
      <p className="pt-[22px] text-[13px] text-muted-foreground">
        <LocalTime />
      </p>
    </header>
  )
}
