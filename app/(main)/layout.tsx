import { Name } from "@/components/site/site-header"
import Toolbar from "@/components/site/toolbar"
import Place from "@/components/site/place"
import SiteFooter from "@/components/site/site-footer"
import GithubContributions from "@/components/github-contributions"
import Reel from "@/components/home/reel"
import { GITHUB_USERNAME, getContributionSummary } from "@/lib/github"
import { getBoardItems } from "@/lib/work"

// The home page and the stack share this frame, as on the reference: two columns,
// centred as a pair. The left holds the name and the page itself; the right
// a few controls and where I am, then the work and what I've pushed lately,
// which stay in view as you go down. Moving between the two pages only
// changes the left, so the reel runs on. Narrower screens take it all in
// one column.
export default async function MainLayout({ children }: { children: React.ReactNode }) {
  const [items, github] = await Promise.all([getBoardItems(), getContributionSummary(30)])
  const work = items.map(({ body: _body, ...item }) => item)

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-[784px] px-6 pb-10 pt-12 sm:px-10 lg:grid lg:grid-cols-[320px_320px] lg:items-start lg:justify-between lg:gap-x-16">
        <header className="reveal flex items-center justify-between gap-6">
          <Name />
          <Toolbar className="lg:hidden" />
        </header>
        <Toolbar place={<Place />} className="reveal hidden h-10 [--i:1] lg:flex" />

        <main>
          {children}
          <SiteFooter />
        </main>

        <aside aria-label="Work" className="reveal sticky top-12 mt-10 hidden [--i:2] lg:block">
          <Reel items={work} />
          {github && <GithubContributions {...github} username={GITHUB_USERNAME} className="mt-6" />}
        </aside>
      </div>
    </div>
  )
}
