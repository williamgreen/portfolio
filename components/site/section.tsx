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
    <section id={id} className={cn("reveal mt-12 scroll-mt-12", className)}>
      <h2 className="mb-3 flex items-center gap-3 text-xs font-semibold text-muted-foreground">
        {label}
        <span aria-hidden="true" className="flex-1 border-t border-dotted border-neutral-300 dark:border-neutral-700" />
      </h2>
      <div className="-mx-1.5 flex flex-col gap-2">{children}</div>
    </section>
  )
}
