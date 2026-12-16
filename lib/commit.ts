import { execSync } from "child_process"

const REPO = "https://github.com/williamgreen/portfolio"

// The commit this build of the site was made from: Vercel says, and
// elsewhere git does
export function lastCommit(): { short: string; href: string } | null {
  let sha = process.env.VERCEL_GIT_COMMIT_SHA ?? ""
  if (!sha) {
    try {
      sha = execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim()
    } catch {
      return null
    }
  }
  return sha ? { short: sha.slice(0, 7), href: `${REPO}/commit/${sha}` } : null
}
