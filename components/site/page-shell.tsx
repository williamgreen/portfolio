import { cn } from "@/lib/utils"
import SiteHeader from "./site-header"
import SiteFooter from "./site-footer"

// The frame round every page: one column, the header at the top and the
// footer at the bottom
export default function PageShell({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-[1180px] px-6 pb-10 pt-12 sm:px-10 sm:pt-20 lg:px-20">
        <div className={cn("max-w-[540px]", className)}>
          <SiteHeader />
          {children}
          <SiteFooter />
        </div>
      </div>
    </div>
  )
}
