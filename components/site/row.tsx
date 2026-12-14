import Link from "next/link"
import { ArrowRight, ArrowUpRight } from "lucide-react"
import { cn } from "@/lib/utils"

export const isExternal = (href: string) => /^(https?:|mailto:)/.test(href)

// The square a line's mark sits in
export function Tile({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[11px] bg-neutral-100/80 text-foreground",
        "shadow-[inset_0_0_0_1px_rgb(0_0_0/0.04)] transition-colors duration-150 group-hover:bg-white dark:bg-neutral-900 dark:group-hover:bg-neutral-800",
        "[&>svg]:transition-transform [&>svg]:duration-200 [&>svg]:ease-out motion-safe:group-hover:[&>svg]:scale-110",
        className,
      )}
    >
      {children}
    </span>
  )
}

// Where a link goes, in a word, for the end of its line: the site's name
// for another site, "Case study" for a page here
export function hintFor(href: string) {
  if (href.startsWith("mailto:")) return "Open mail"
  if (!isExternal(href)) return "Case study"
  return new URL(href).hostname.replace(/^www\./, "")
}

// One line in a list: a mark, a name, a few words, and at the end where it
// goes, always showing: the site it opens with an arrow up and out, or a page
// here with an arrow across
export function Row({
  href,
  title,
  detail,
  tile,
  hint,
  extra,
  className,
  ...props
}: {
  href: string
  title: React.ReactNode
  detail?: React.ReactNode
  tile?: React.ReactNode
  // Defaults to hintFor(href)
  hint?: string
  // Before the hint, e.g. a copy button
  extra?: React.ReactNode
  className?: string
} & Omit<React.ComponentProps<typeof Link>, "href" | "title">) {
  const out = isExternal(href)
  const Arrow = out ? ArrowUpRight : ArrowRight
  return (
    <Link
      href={href}
      {...(out && !href.startsWith("mailto:") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={cn(
        "group flex items-center gap-3.5 rounded-[12px] p-1.5 pr-3 transition-[background-color,transform] duration-150",
        "hover:bg-neutral-100/80 focus-visible:bg-neutral-100 focus-visible:outline-none active:scale-[0.985] dark:hover:bg-neutral-900 dark:focus-visible:bg-neutral-900",
        className,
      )}
      {...props}
    >
      {tile}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium leading-5 text-foreground">{title}</span>
        {detail && <span className="block truncate leading-5 text-muted-foreground">{detail}</span>}
      </span>
      {extra}
      <span className="flex shrink-0 items-center gap-1 text-[13px] text-neutral-400 transition-colors duration-150 group-hover:text-foreground group-focus-visible:text-foreground">
        <span className="max-sm:hidden">{hint ?? hintFor(href)}</span>
        <Arrow
          aria-hidden="true"
          className={cn(
            "h-3.5 w-3.5 transition-transform duration-200 ease-out",
            out
              ? "motion-safe:group-hover:-translate-y-px motion-safe:group-hover:translate-x-px"
              : "motion-safe:group-hover:translate-x-0.5",
          )}
        />
      </span>
    </Link>
  )
}
