import Link from "next/link"
import { Metadata } from "next"
import PageShell from "@/components/site/page-shell"
import PageTitle from "@/components/site/page-title"

export const metadata: Metadata = {
  title: "Colophon",
}

function Out({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} target="_blank" rel="noopener noreferrer" className="link">
      {children}
    </Link>
  )
}

export default function AboutPage() {
  return (
    <PageShell>
      <PageTitle title="Colophon">How this site is made.</PageTitle>
      <div className="reveal mt-10 max-w-[560px] space-y-4 text-muted-foreground [--i:2]">
        <p>
          Built with <Out href="https://nextjs.org/">Next.js</Out> and{" "}
          <Out href="https://tailwindcss.com/">Tailwind</Out>, and hosted on{" "}
          <Out href="https://vercel.com/">Vercel</Out>. Designed in <Out href="https://figma.com">Figma</Out>.
        </p>
        <p>
          Set in <Out href="https://rsms.me/inter/">Inter</Out> by Rasmus Andersson. The layout owes a lot to{" "}
          <Out href="https://ch.sh/">Charles Shin</Out>&apos;s site.
        </p>
        <p>The content on this site is copyrighted.</p>
      </div>
    </PageShell>
  )
}
