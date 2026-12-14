import Link from "next/link"
import SiteHeader from "@/components/site/site-header"
import SiteFooter from "@/components/site/site-footer"
import Section from "@/components/site/section"
import { LinkRow } from "@/components/site/row"
import DownloadRow from "@/components/site/download-row"
import { WorkPreview, WorkRows, WorkShowcase } from "@/components/home/work-showcase"
import { getBoardItems, getIconPacks } from "@/lib/work"

const CONNECT = [
  { label: "Message", value: "Contact form", href: "/contact" },
  { label: "Call", value: "Book 15 minutes", href: "https://calendly.com/willgreen/15min?back=1" },
  { label: "X", value: "@willtgr", href: "https://x.com/willtgr" },
  { label: "Instagram", value: "@willtg", href: "https://instagram.com/willtg" },
  { label: "LinkedIn", value: "William Green", href: "https://www.linkedin.com/in/williamanthonygreen/" },
  { label: "GitHub", value: "williamgreen", href: "https://github.com/williamgreen" },
  { label: "Cosmos", value: "willgreen", href: "https://www.cosmos.so/willgreen" },
]

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} target="_blank" rel="noopener noreferrer" className="link">
      {children}
    </Link>
  )
}

export default async function HomePage() {
  const [items, packs] = await Promise.all([getBoardItems(), getIconPacks()])
  const work = items.map(({ body: _body, ...item }) => item)

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-[560px] px-6 pb-10 pt-12 sm:pt-16 lg:max-w-[816px]">
        <SiteHeader />

        <WorkShowcase items={work}>
          <div className="lg:grid lg:grid-cols-2 lg:gap-16">
            <main>
              <div className="reveal mt-10 space-y-4 text-muted-foreground [--i:1]">
                <p>
                  Based in Bristol, UK. Currently designing at <Out href="https://www.ravelin.com/">Ravelin</Out>,
                  where we make software that helps companies detect and prevent fraud.
                </p>
                <p>
                  On the side I&apos;m building <Out href="https://usemacro.app">Macro</Out>, a simple calorie
                  tracker, and <Out href="https://ourscene.uk">Scene</Out>, a home for the gigs you&apos;ve been
                  to. I also work part-time as a <Out href="https://instagram.com/willgmoves">personal trainer</Out>.
                </p>
                <p>
                  Occasionally available for freelance work.{" "}
                  <Link href="/contact" className="link">
                    Send a message
                  </Link>{" "}
                  or <Out href="https://calendly.com/willgreen/15min?back=1">book a call</Out>.
                </p>
              </div>

              <Section label="Work" id="work" className="[--i:2]">
                <div className="px-3 pb-3 pt-1 lg:hidden">
                  <WorkPreview />
                </div>
                <WorkRows />
              </Section>

              <Section label="Free icons" id="downloads" className="[--i:3]">
                {packs.map(({ body: _body, ...pack }) => (
                  <DownloadRow key={pack.slug} pack={pack} />
                ))}
              </Section>

              <Section label="Connect" className="[--i:4]">
                {CONNECT.map((link) => (
                  <LinkRow key={link.label} {...link} />
                ))}
              </Section>
            </main>

            <aside className="hidden lg:block">
              <div className="reveal sticky top-16 mt-10 [--i:2]">
                <WorkPreview />
              </div>
            </aside>
          </div>
        </WorkShowcase>

        <SiteFooter />
      </div>
    </div>
  )
}
