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

// One line in a list: a mark, a name, a few words, and an arrow that says
// where it goes (up and out for another site, across for a page here). The
// arrow waits for the pointer where there is one, and is always there on
// touch screens.
export function Row({
  href,
  title,
  detail,
  tile,
  trailing,
  className,
  ...props
}: {
  href: string
  title: React.ReactNode
  detail?: React.ReactNode
  tile?: React.ReactNode
  trailing?: React.ReactNode
  className?: string
} & Omit<React.ComponentProps<typeof Link>, "href" | "title">) {
  const out = isExternal(href)
  const Arrow = out ? ArrowUpRight : ArrowRight
  return (
    <Link
      href={href}
      {...(out && !href.startsWith("mailto:") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={cn(
        "group flex items-center gap-3.5 rounded-[14px] p-1.5 pr-3 transition-[background-color,transform] duration-150",
        "hover:bg-neutral-100 focus-visible:bg-neutral-100 focus-visible:outline-none active:scale-[0.985] dark:hover:bg-neutral-900 dark:focus-visible:bg-neutral-900",
        className,
      )}
      {...props}
    >
      {tile}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium leading-5 text-foreground">{title}</span>
        {detail && <span className="block truncate leading-5 text-muted-foreground">{detail}</span>}
      </span>
      {trailing}
      <Arrow
        aria-hidden="true"
        className={cn(
          "h-3.5 w-3.5 shrink-0 text-neutral-400 transition-[opacity,transform] duration-200 ease-out",
          "[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-visible:opacity-100",
          out
            ? "motion-safe:[@media(hover:hover)]:-translate-x-0.5 motion-safe:[@media(hover:hover)]:translate-y-0.5 group-hover:translate-x-0 group-hover:translate-y-0"
            : "motion-safe:[@media(hover:hover)]:-translate-x-1 group-hover:translate-x-0",
        )}
      />
    </Link>
  )
}
