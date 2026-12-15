import Link from "next/link"
import GithubContributions from "@/components/github-contributions"
import { GITHUB_USERNAME, getRecentContributions } from "@/lib/github"

const DIM =
  "transition-opacity duration-300 ease-out group-hover:opacity-25 group-focus-visible:opacity-25 motion-reduce:transition-none"

// Every page's header: the name and what I do, and beside it what I've been
// pushing to GitHub lately
export default async function SiteHeader() {
  const contributions = await getRecentContributions(14)
  return (
    <header className="reveal flex items-start justify-between gap-6">
      <div>
        {/* Only the name links home. On hover only "Will T G" stays lit: a nod to will.tg */}
        <Link
          href="/"
          className="group -m-1 block w-fit rounded-md p-1 text-base font-medium leading-6 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Will T<span className={DIM}>ony</span> G<span className={DIM}>reen</span>
        </Link>
        <p className="leading-5 text-muted-foreground">Software Designer</p>
      </div>
      {contributions && <GithubContributions days={contributions} username={GITHUB_USERNAME} />}
    </header>
  )
}
