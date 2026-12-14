import Link from "next/link"

// The green dot: the avatar I use elsewhere, and the favicon. Pointed at,
// it flashes through other colours as bright as its green (see .dot-flash).
export function Dot({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`dot-flash inline-block shrink-0 rounded-full bg-[#C0FE13] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)] ${className}`}
    />
  )
}

export default function SiteFooter() {
  return (
    <footer className="reveal mt-24 flex items-center justify-between gap-4 text-[13px] text-muted-foreground">
      <div className="flex items-center gap-2.5">
        <Dot className="h-4 w-4" />
        <span>
          Will Green © {new Date().getFullYear()}
          <span className="px-1.5">·</span>
          <Link href="/about" className="link-quiet">
            Colophon
          </Link>
        </span>
      </div>
      <span>Bristol, UK</span>
    </footer>
  )
}
