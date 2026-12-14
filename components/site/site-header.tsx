import Link from "next/link"
import GithubContributions from "@/components/github-contributions"
import { GITHUB_USERNAME, getRecentContributions } from "@/lib/github"

// Every page's header: the name and what I do, and beside it what I've been
// pushing to GitHub lately
export default async function SiteHeader() {
  const contributions = await getRecentContributions(30)
  return (
    <header className="reveal flex items-start justify-between gap-6">
      <Link href="/" className="group -m-1 rounded-md p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <p className="text-base font-medium leading-6 text-foreground">Will Green</p>
        <p className="leading-5 text-muted-foreground">Software Designer</p>
      </Link>
      {contributions && <GithubContributions days={contributions} username={GITHUB_USERNAME} />}
    </header>
  )
}
