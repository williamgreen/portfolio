import Link from "next/link"
import { ArrowDown, ArrowRight, ArrowUpRight } from "lucide-react"
import { cn } from "@/lib/utils"
import type { CardItem } from "./card-face"

// Where a card leads, which depends on what sort of work it is
export function cardAction(item: CardItem) {
  switch (item.kind) {
    case "icons":
      return {
        label: item.price ? `Download · ${item.price}` : "Download",
        href: item.externalLink ?? "#",
        external: true,
        Icon: ArrowDown,
      }
    case "app":
      return { label: "Visit site", href: item.externalLink ?? item.websiteLink ?? "#", external: true, Icon: ArrowUpRight }
    default:
      return { label: "Read case study", href: `/work/${item.slug}`, external: false, Icon: ArrowRight }
  }
}

export function kindLabel(item: CardItem) {
  if (item.kind === "icons") return "Icon pack"
  if (item.kind === "app") return "App"
  return "Case study"
}

// The button under a card: dark for downloads, so a free download is the
// first thing you see, and quieter for the rest
export function CardActionLink({
  item,
  className,
  tabIndex,
  draggable,
}: {
  item: CardItem
  className?: string
  tabIndex?: number
  draggable?: boolean
}) {
  const { label, href, external, Icon } = cardAction(item)
  const download = item.kind === "icons"
  return (
    <Link
      href={href}
      tabIndex={tabIndex}
      draggable={draggable}
      {...(external && { target: "_blank", rel: "noopener noreferrer" })}
      className={cn(
        "group inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors",
        download
          ? "bg-[#34C759] text-white hover:bg-[#2DB04F]"
          : "bg-foreground text-background hover:bg-neutral-700 dark:hover:bg-neutral-300",
        className,
      )}
    >
      {label}
      <Icon
        aria-hidden="true"
        className={cn(
          "h-4 w-4 transition-transform",
          download && "motion-safe:group-hover:translate-y-0.5",
          external && !download && "motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5",
          !external && "motion-safe:group-hover:translate-x-0.5",
        )}
      />
    </Link>
  )
}
