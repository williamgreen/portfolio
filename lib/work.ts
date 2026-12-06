import fs from "node:fs"
import path from "node:path"
import matter from "gray-matter"

const WORK_DIR = path.join(process.cwd(), "content/work")

export interface WorkCoverImage {
  src: string
  alt: string
  width: number
  height: number
}

// What sort of thing it is, which decides what its card leads to: an app
// links out to its site, a case study to its page here, and an icon pack to
// its (free) download
export type WorkKind = "app" | "case-study" | "icons"

export interface WorkItem {
  slug: string
  kind: WorkKind
  title: string
  subtitle: string
  company: string
  year: string
  // Place in the homepage deck (lowest first); items without one go last
  deck?: number
  // Shown on downloads, e.g. "Free"
  price?: string
  websiteLink?: string
  externalLink?: string
  featured?: boolean
  order?: number
  wide?: boolean
  coverImage?: WorkCoverImage
  coverVideo?: string[]
  coverPoster?: string
  coverBleed?: boolean
  // The portrait card used by the homepage deck (see scripts/make-work-art.py)
  card?: WorkCardArt
  body: string
}

export interface WorkCardArt {
  // How the art sits on the card's plain background: "phone" is a bare
  // screen that runs off the bottom, "full" fills the whole card (art made at
  // 4:5 with the background in it), "icon" is an app icon in the middle
  layout: "phone" | "full" | "icon"
  // Finished still
  image: string
  // First frame of the video, shown until it plays
  poster?: string
  video?: string[]
  // Where in the video (seconds) the still was taken, so playing starts
  // from the same picture
  stillAt?: number
  // More screens that take turns after the still while the card is open
  screens?: string[]
}

type WorkFrontmatter = {
  kind?: WorkKind
  title: string
  subtitle?: string
  company: string
  year?: string | number
  deck?: number
  price?: string
  website?: string
  link?: string
  featured?: boolean
  order?: number
  wide?: boolean
  cover?: string
  coverVideo?: string | string[]
  coverPoster?: string
  coverBleed?: boolean
  coverAlt?: string
  card?: string
  cardLayout?: WorkCardArt["layout"]
  cardPoster?: string
  cardStillAt?: number
  cardVideo?: string | string[]
  cardScreens?: string[]
}

function getPngSize(filePath: string): { width: number; height: number } {
  const buffer = fs.readFileSync(filePath)
  const isPng =
    buffer.length >= 24 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47

  if (isPng) {
    return {
      width: buffer.readUInt32BE(16),
      height: buffer.readUInt32BE(20),
    }
  }

  return { width: 1096, height: 1096 }
}

function resolveCover(cover: string | undefined, coverAlt: string | undefined, title: string): WorkCoverImage | undefined {
  if (!cover) return undefined

  const publicPath = path.join(process.cwd(), "public", cover.replace(/^\//, ""))
  const size = fs.existsSync(publicPath) ? getPngSize(publicPath) : { width: 1096, height: 1096 }

  return {
    src: cover,
    alt: coverAlt || title,
    width: size.width,
    height: size.height,
  }
}

function parseWorkFile(filename: string): WorkItem {
  const slug = filename.replace(/\.md$/, "")
  const raw = fs.readFileSync(path.join(WORK_DIR, filename), "utf8")
  const { data, content } = matter(raw)
  const frontmatter = data as WorkFrontmatter

  return {
    slug,
    kind: frontmatter.kind ?? (frontmatter.link ? "app" : "case-study"),
    title: frontmatter.title,
    subtitle: frontmatter.subtitle || "",
    company: frontmatter.company,
    year: frontmatter.year === undefined ? "" : String(frontmatter.year),
    deck: typeof frontmatter.deck === "number" ? frontmatter.deck : undefined,
    price: frontmatter.price,
    websiteLink: frontmatter.website,
    externalLink: frontmatter.link,
    featured: Boolean(frontmatter.featured),
    order: typeof frontmatter.order === "number" ? frontmatter.order : undefined,
    wide: Boolean(frontmatter.wide),
    coverImage: resolveCover(frontmatter.cover, frontmatter.coverAlt, frontmatter.title),
    coverVideo: frontmatter.coverVideo ? [frontmatter.coverVideo].flat() : undefined,
    coverPoster: frontmatter.coverPoster,
    coverBleed: Boolean(frontmatter.coverBleed),
    card: frontmatter.card
      ? {
          layout: frontmatter.cardLayout ?? "full",
          image: frontmatter.card,
          poster: frontmatter.cardPoster,
          stillAt: frontmatter.cardStillAt,
          video: frontmatter.cardVideo ? [frontmatter.cardVideo].flat() : undefined,
          screens: frontmatter.cardScreens,
        }
      : undefined,
    body: content.trim(),
  }
}

function sortWorkItems(items: WorkItem[]): WorkItem[] {
  return [...items].sort((a, b) => {
    const yearA = Number.parseInt(String(a.year), 10) || 0
    const yearB = Number.parseInt(String(b.year), 10) || 0
    if (yearA !== yearB) return yearB - yearA
    if (Boolean(a.featured) !== Boolean(b.featured)) return a.featured ? -1 : 1
    const orderA = a.order ?? Number.MAX_SAFE_INTEGER
    const orderB = b.order ?? Number.MAX_SAFE_INTEGER
    if (orderA !== orderB) return orderA - orderB
    return a.title.localeCompare(b.title)
  })
}

export async function getWorkItems(): Promise<WorkItem[]> {
  if (!fs.existsSync(WORK_DIR)) return []

  const files = fs.readdirSync(WORK_DIR).filter((file) => file.endsWith(".md"))
  return sortWorkItems(files.map(parseWorkFile))
}

// Everything with a card, in the order the homepage deck deals it
export async function getDeckItems(): Promise<WorkItem[]> {
  const items = (await getWorkItems()).filter((item) => item.card)
  return items.sort((a, b) => (a.deck ?? Number.MAX_SAFE_INTEGER) - (b.deck ?? Number.MAX_SAFE_INTEGER))
}

export async function getCaseStudies(): Promise<WorkItem[]> {
  return (await getWorkItems()).filter((item) => item.kind === "case-study")
}

export async function getWorkItem(slug: string): Promise<WorkItem | null> {
  const filename = `${slug}.md`
  const filePath = path.join(WORK_DIR, filename)
  if (!fs.existsSync(filePath)) return null
  const item = parseWorkFile(filename)
  // External items link straight out from their card and have no work page
  return item.externalLink ? null : item
}
