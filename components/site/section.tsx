import { cn } from "@/lib/utils"

// A labelled section: a small grey label, and a dotted rule running on from it
export default function Section({
  label,
  id,
  className,
  children,
}: {
  label: string
  id?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <section id={id} className={cn("reveal mt-14 scroll-mt-12", className)}>
      <h2 className="mb-2 flex items-center gap-3 text-[13px] text-muted-foreground">
        {label}
        <span aria-hidden="true" className="h-px flex-1 border-t border-dotted border-neutral-300 dark:border-neutral-700" />
      </h2>
      <div className="-mx-1.5">{children}</div>
    </section>
  )
}
