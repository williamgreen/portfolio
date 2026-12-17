import fs from "node:fs"
import path from "node:path"
import matter from "gray-matter"

const WORK_DIR = path.join(process.cwd(), "content/work")

// The path, if there's a file there in public/
function publicFile(src: string) {
  return fs.existsSync(path.join(process.cwd(), "public", src)) ? src : undefined
}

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
  // The preview: the work in a light browser window or phone on a soft grey,
  // all drawn alike (by scripts/make-previews.py), and its video if it moves
  preview?: string
  previewVideo?: string[]
  // The homepage reel's slide: 16:9, the bare page or a row of bare screens
  // on nothing (by scripts/make-reel.py: the reel lays the grey under them,
  // so only the mock-up moves between projects), and its video if it moves,
  // played as it shows
  reel?: string
  reelVideo?: string[]
  // The same on the dark grey, for dark mode
  reelVideoDark?: string[]
  coverBleed?: boolean
  // The portrait card used by the lab's decks (see scripts/make-work-art.py)
  card?: WorkCardArt
  // The landscape card the homepage lays on its board
  board?: WorkBoardArt
  // Icon packs only: the app the icons are for, as its name reads on a home
  // screen, and the pack's icon
  appName?: string
  icon?: string
  body: string
}

// A card on the homepage board: 4:3, the same plain grey as every card, with
// the work on it as bare screens and UI, as on the reference's index
export interface WorkBoardArt {
  // How the work sits on the grey: "phone" is one bare screen, centred and
  // running off the bottom; "screens" is several screens side by side; "full"
  // is art made at 4:3 with the grey already in it (by
  // scripts/make-work-art.py --format board)
  layout: "phone" | "screens" | "full"
  // The still, shown until the card plays: the finished state of the video,
  // or the first screen
  image: string
  // "screens" only: the screens after the first, left to right
  screens?: string[]
  // First frame of the video
  poster?: string
  video?: string[]
  // Where in the video (seconds) the still was taken, so playing starts
  // from the same picture
  stillAt?: number
  // The stretch of the video (seconds, from and to) that shows the still's
  // picture, if most of it doesn't (Macro's count): stopped outside it, the
  // card fades from where it got to (see BoardVideo)
  rest?: [number, number]
  // "full" only: the same art made for the dark theme, its grey a dark one
  dark?: { image: string; video?: string[] }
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
  board?: string
  boardLayout?: WorkBoardArt["layout"]
  boardScreens?: string[]
  boardPoster?: string
  boardStillAt?: number
  boardRest?: [number, number]
  boardVideo?: string | string[]
  boardDark?: string
  boardDarkVideo?: string | string[]
  appName?: string
  icon?: string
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
    preview: publicFile(`/images/work/${slug}-preview.jpg`),
    previewVideo: publicFile(`/images/work/${slug}-preview.mp4`)
      ? [`/images/work/${slug}-preview.mp4`, `/images/work/${slug}-preview.webm`]
      : undefined,
    reel: publicFile(`/images/work/${slug}-reel.webp`),
    reelVideo: publicFile(`/images/work/${slug}-reel.mp4`)
      ? [`/images/work/${slug}-reel.mp4`, `/images/work/${slug}-reel.webm`]
      : undefined,
    reelVideoDark: publicFile(`/images/work/${slug}-reel-dark.mp4`)
      ? [`/images/work/${slug}-reel-dark.mp4`, `/images/work/${slug}-reel-dark.webm`]
      : undefined,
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
    board: frontmatter.board
      ? {
          layout: frontmatter.boardLayout ?? "full",
          image: frontmatter.board,
          screens: frontmatter.boardScreens,
          poster: frontmatter.boardPoster,
          stillAt: frontmatter.boardStillAt,
          rest: frontmatter.boardRest,
          video: frontmatter.boardVideo ? [frontmatter.boardVideo].flat() : undefined,
          dark: frontmatter.boardDark
            ? {
                image: frontmatter.boardDark,
                video: frontmatter.boardDarkVideo ? [frontmatter.boardDarkVideo].flat() : undefined,
              }
            : undefined,
        }
      : undefined,
    appName: frontmatter.appName,
    icon: frontmatter.icon,
    body: content.trim(),
  }
}

// Lowest deck number first, then anything without one
function byDeck(a: WorkItem, b: WorkItem) {
  return (a.deck ?? Number.MAX_SAFE_INTEGER) - (b.deck ?? Number.MAX_SAFE_INTEGER)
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

// Everything with a card, in the order the lab's decks deal it
export async function getDeckItems(): Promise<WorkItem[]> {
  const items = (await getWorkItems()).filter((item) => item.card)
  return items.sort(byDeck)
}

// The work laid out on the homepage board (the apps and case studies, not
// the icon packs), in the same order as the decks. The board's layouts place
// the cards by this order.
export async function getBoardItems(): Promise<WorkItem[]> {
  const items = (await getWorkItems()).filter((item) => item.board)
  return items.sort(byDeck)
}

// The free icon packs, shown under the board as app icons
export async function getIconPacks(): Promise<WorkItem[]> {
  const items = (await getWorkItems()).filter((item) => item.kind === "icons" && item.icon)
  return items.sort(byDeck)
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
