import Link from "next/link";
import SiteHeader from "@/components/site/site-header";
import SiteFooter from "@/components/site/site-footer";
import Section from "@/components/site/section";
import { Row, Tile } from "@/components/site/row";
import DownloadRow from "@/components/site/download-row";
import CopyEmail, { EMAIL } from "@/components/site/copy-email"
import CopyEmailRow from "@/components/site/copy-email-row";
import WorkList from "@/components/home/work-list";
import {
  CosmosGlyph,
  GitHubGlyph,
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
    title: "William Green",
    detail: "LinkedIn",
    href: "https://www.linkedin.com/in/williamanthonygreen/",
    Glyph: LinkedInGlyph,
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
      <div className="mx-auto max-w-[960px] px-6 pb-10 pt-12 sm:px-10 sm:pt-20">
        <div className="max-w-[540px]">
          <SiteHeader />

          <main>
            <div className="reveal mt-10 space-y-4 text-pretty text-muted-foreground [--i:1]">
              <p>
                Currently Staff Designer at{" "}
                <Out href="https://www.ravelin.com/">Ravelin</Out>, making
                software that helps companies detect and prevent fraud.
                Previously at <Out href="https://www.microsoft.com/">Microsoft</Out>,{" "}
                <Out href="https://beamery.com/">Beamery</Out>,{" "}
                <Out href="https://www.iwoca.co.uk/">iwoca</Out> and{" "}
                <Out href="https://www.oaknorth.co.uk/">OakNorth</Out>.
              </p>
              <p>
                I love crafting products that are effortless to use and solve
                meaningful problems.
              </p>
              <p>
                On the side I&apos;m building{" "}
                <Out href="https://ourpractice.co/">Practice</Out>, a CRM for
                coaches, inspired by my part-time work as a{" "}
                <Out href="https://instagram.com/willgmoves">
                  personal trainer
                </Out>
                .
              </p>
              <p>
                Reach me at{" "}
                <a href={`mailto:${EMAIL}`} className="link">
                  {EMAIL}
                </a>
                <CopyEmail className="ml-0.5 -mt-0.5" /> or DM me on{" "}
                <Out href="https://x.com/willtgr">x.com</Out>
              </p>
            </div>

            <Section label="Projects" id="projects" className="[--i:2]">
              <WorkList items={work} />
            </Section>

            <Section label="Iconography" id="downloads" className="[--i:3]">
              {packs.map(({ body: _body, ...pack }) => (
                <DownloadRow key={pack.slug} pack={pack} />
              ))}
            </Section>

            <Section label="Connect" id="connect" className="[--i:4]">
              <CopyEmailRow
                tile={
                  <Tile>
                    <MailGlyph />
                  </Tile>
                }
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
