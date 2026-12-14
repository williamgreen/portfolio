import Link from "next/link";
import SiteHeader from "@/components/site/site-header";
import SiteFooter from "@/components/site/site-footer";
import Section from "@/components/site/section";
import { Row, Tile } from "@/components/site/row";
import DownloadRow from "@/components/site/download-row";
import CopyEmail, { EMAIL } from "@/components/site/copy-email";
import WorkList from "@/components/home/work-list";
import {
  CalendarGlyph,
  CosmosGlyph,
  GitHubGlyph,
  InstagramGlyph,
  LinkedInGlyph,
  MailGlyph,
  XGlyph,
} from "@/components/site/glyphs";
import { getBoardItems, getIconPacks } from "@/lib/work";

const ELSEWHERE = [
  {
    title: "@willtgr",
    detail: "X",
    href: "https://x.com/willtgr",
    Glyph: XGlyph,
  },
  {
    title: "@willtg",
    detail: "Instagram",
    href: "https://instagram.com/willtg",
    Glyph: InstagramGlyph,
  },
  {
    title: "William Green",
    detail: "LinkedIn",
    href: "https://www.linkedin.com/in/williamanthonygreen/",
    Glyph: LinkedInGlyph,
  },
  {
    title: "williamgreen",
    detail: "GitHub",
    href: "https://github.com/williamgreen",
    Glyph: GitHubGlyph,
  },
  {
    title: "willgreen",
    detail: "Cosmos",
    href: "https://www.cosmos.so/willgreen",
    Glyph: CosmosGlyph,
  },
  {
    title: "15 minutes",
    detail: "Book a call",
    href: "https://calendly.com/willgreen/15min?back=1",
    Glyph: CalendarGlyph,
  },
];

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="link"
    >
      {children}
    </Link>
  );
}

export default async function HomePage() {
  const [items, packs] = await Promise.all([getBoardItems(), getIconPacks()]);
  const work = items.map(({ body: _body, ...item }) => item);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-[1180px] px-6 pb-10 pt-12 sm:px-10 sm:pt-20 lg:px-20">
        <div className="max-w-[540px]">
          <SiteHeader />

          <main>
            <div className="reveal mt-10 space-y-4 text-pretty text-muted-foreground [--i:1]">
              <p>
                Based in Bristol, UK. Currently designing at{" "}
                <Out href="https://www.ravelin.com/">Ravelin</Out>, where we
                make software that helps companies detect and prevent fraud.
              </p>
              <p>
                On the side I&apos;m building{" "}
                <Out href="https://usemacro.app">Macro</Out>, a simple calorie
                tracker, and <Out href="https://ourscene.uk">Scene</Out>, a home
                for the gigs you&apos;ve been to. I also work part-time as a{" "}
                <Out href="https://instagram.com/willgmoves">
                  personal trainer
                </Out>
                .
              </p>
              <p>
                Occasionally available for freelance work. Say hello at{" "}
                <a href={`mailto:${EMAIL}`} className="link">
                  {EMAIL}
                </a>
                <CopyEmail className="ml-0.5 -mt-0.5" />
              </p>
            </div>

            <Section label="Projects" id="projects" className="[--i:2]">
              <WorkList items={work} />
            </Section>

            <Section label="Free icons" id="downloads" className="[--i:3]">
              {packs.map(({ body: _body, ...pack }) => (
                <DownloadRow key={pack.slug} pack={pack} />
              ))}
            </Section>

            <Section label="Connect" id="connect" className="[--i:4]">
              <Row
                href={`mailto:${EMAIL}`}
                title={EMAIL}
                detail="Email"
                tile={
                  <Tile>
                    <MailGlyph />
                  </Tile>
                }
                extra={<CopyEmail className="-my-1" />}
              />
              {ELSEWHERE.map(({ Glyph, ...link }) => (
                <Row
                  key={link.href}
                  {...link}
                  tile={
                    <Tile>
                      <Glyph />
                    </Tile>
                  }
                />
              ))}
            </Section>
          </main>

          <SiteFooter />
        </div>
      </div>
    </div>
  );
}
