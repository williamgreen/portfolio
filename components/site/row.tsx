import Link from "next/link"
import { ArrowRight, ArrowUpRight } from "lucide-react"
import { cn } from "@/lib/utils"

export const isExternal = (href: string) => /^(https?:|mailto:)/.test(href)

// The square a line's mark sits in
export function Tile({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-neutral-50 text-foreground",
        "shadow-[inset_0_0_0_1px_rgb(0_0_0/0.04)] transition-colors duration-150 group-hover:bg-white dark:bg-white/[0.05] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.05)] dark:group-hover:bg-white/[0.09]",
        "[&>svg]:transition-transform [&>svg]:duration-200 [&>svg]:ease-out motion-safe:group-hover:[&>svg]:scale-110",
        className,
      )}
    >
      {children}
    </span>
  )
}

// The arrow at the end of a line, saying where it goes: up and out for
// another site, across for a page here. It waits for the pointer where there
// is one, and is always there on touch screens.
export const ROW_ICON = cn(
  "h-3.5 w-3.5 shrink-0 text-neutral-400 transition-[opacity,transform,color] duration-200 ease-out group-hover:text-foreground",
  "[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-visible:opacity-100",
)

export const ROW = cn(
  "group flex w-full items-center gap-4 rounded-[10px] p-1.5 pr-3 text-left transition-[background-color,transform] duration-150",
  "hover:bg-neutral-100 focus-visible:bg-neutral-100 focus-visible:outline-none active:scale-[0.985] dark:hover:bg-white/[0.04] dark:focus-visible:bg-white/[0.04]",
)

// One line in a list: a mark, a name, a few words, and the arrow
export function Row({
  href,
  title,
  detail,
  tile,
  className,
  ...props
}: {
  href: string
  title: React.ReactNode
  detail?: React.ReactNode
  tile?: React.ReactNode
  className?: string
} & Omit<React.ComponentProps<typeof Link>, "href" | "title">) {
  const out = isExternal(href)
  const Arrow = out ? ArrowUpRight : ArrowRight
  return (
    <Link
      href={href}
      {...(out && !href.startsWith("mailto:") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={cn(ROW, className)}
      {...props}
    >
      {tile}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium leading-5 text-foreground">{title}</span>
        {detail && <span className="block truncate leading-5 text-muted-foreground">{detail}</span>}
      </span>
      <Arrow
        aria-hidden="true"
        className={cn(
          ROW_ICON,
          out
            ? "motion-safe:-translate-x-px motion-safe:translate-y-px motion-safe:group-hover:translate-x-0 motion-safe:group-hover:translate-y-0"
            : "motion-safe:-translate-x-0.5 motion-safe:group-hover:translate-x-0",
        )}
      />
    </Link>
  )
}
