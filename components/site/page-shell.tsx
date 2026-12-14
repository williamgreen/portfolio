import { cn } from "@/lib/utils"
import SiteHeader from "./site-header"
import SiteFooter from "./site-footer"

// The frame round every page: one column, the header at the top and the
// footer at the bottom
export default function PageShell({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className={cn("mx-auto max-w-[560px] px-6 lg:max-w-[816px] pb-10 pt-12 sm:pt-16", className)}>
        <SiteHeader />
        {children}
        <SiteFooter />
      </div>
    </div>
  )
}
