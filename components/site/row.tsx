import Link from "next/link"
import { ArrowRight, ArrowUpRight } from "lucide-react"
import { cn } from "@/lib/utils"

const external = (href: string) => /^https?:/.test(href)

// One line in a list: something to go to, with a few words about it
export function Row({
  href,
  title,
  detail,
  leading,
  trailing,
  className,
  ...props
}: {
  href: string
  title: React.ReactNode
  detail?: React.ReactNode
  leading?: React.ReactNode
  trailing?: React.ReactNode
  className?: string
} & Omit<React.ComponentProps<typeof Link>, "href" | "title">) {
  return (
    <Link
      href={href}
      {...(external(href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={cn(
        "group flex items-center gap-3.5 rounded-xl px-3 py-2.5 transition-colors duration-150",
        "hover:bg-neutral-100 focus-visible:bg-neutral-100 focus-visible:outline-none dark:hover:bg-neutral-900 dark:focus-visible:bg-neutral-900",
        className,
      )}
      {...props}
    >
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-foreground">{title}</span>
        {detail && <span className="block truncate text-muted-foreground">{detail}</span>}
      </span>
      {trailing}
    </Link>
  )
}

// A line with the name on the left and the handle on the right
export function LinkRow({ href, label, value }: { href: string; label: string; value: string }) {
  const out = external(href)
  const Arrow = out ? ArrowUpRight : ArrowRight
  return (
    <Link
      href={href}
      {...(out ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className="group flex items-center gap-3 rounded-xl px-3 py-2 transition-colors duration-150 hover:bg-neutral-100 focus-visible:bg-neutral-100 focus-visible:outline-none dark:hover:bg-neutral-900 dark:focus-visible:bg-neutral-900"
    >
      <span className="font-medium text-foreground">{label}</span>
      <span className="ml-auto truncate text-muted-foreground">{value}</span>
      <Arrow aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" />
    </Link>
  )
}
