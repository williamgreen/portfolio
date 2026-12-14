import { cn } from "@/lib/utils"

// A labelled section: a small grey label, and how many things are in it
export default function Section({
  label,
  count,
  id,
  className,
  children,
}: {
  label: string
  count?: number
  id?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <section id={id} className={cn("reveal mt-14 scroll-mt-12", className)}>
      <h2 className="mb-2 flex items-baseline gap-2 text-[13px] text-muted-foreground">
        {label}
        {count !== undefined && (
          <span className="text-[11px] tabular-nums text-neutral-300 dark:text-neutral-600">
            {String(count).padStart(2, "0")}
          </span>
        )}
      </h2>
      <div className="-mx-1.5">{children}</div>
    </section>
  )
}
