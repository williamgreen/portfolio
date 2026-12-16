// Small marks for the tiles beside each line: each project's and app's own
// mark, and the services I'm on. Drawn on a 24px grid, in the text colour.

type GlyphProps = { className?: string }

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
}

function Svg({ className, children }: GlyphProps & { children: React.ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className={className}>
      {children}
    </svg>
  )
}

// The projects' own marks, redrawn in one quiet style

// Macro: its fork and knife
export function MacroGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <path d="M6.5 4v4.5a2.5 2.5 0 0 0 5 0V4M9 4v16M16.5 20V4c1.9.9 3 3.4 3 7.5h-3" {...stroke} />
    </Svg>
  )
}

// Ravelin: a star fort, its bastions round a pentagon keep, the keep
// centred on the fort (both centroids at y 12.9)
export function RavelinGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <path d="M10.8 7.0L9.8 5.8L12.0 2.9L14.1 5.8L13.1 7.0L17.2 10.0L18.0 8.7L21.5 9.8L19.4 12.8L17.9 12.2L16.3 17.0L17.9 17.4L17.8 21.0L14.4 19.9L14.5 18.4L9.4 18.4L9.5 19.9L6.1 21.0L6.0 17.4L7.6 17.0L6.0 12.2L4.6 12.8L2.4 9.8L5.9 8.7L6.7 10.0Z" {...stroke} />
      <path d="M12.0 10.3L14.4 12.1L13.5 15.0L10.4 15.0L9.5 12.1Z" {...stroke} />
    </Svg>
  )
}

// Scene: a stepped block of bricks, drawn in isometric
export function SceneGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <path d="M4.4 14.3L14.9 20.4L14.9 16.4L9.6 13.4L9.6 9.4L4.4 6.4L4.4 14.3M9.1 3.6L14.4 6.7L14.4 10.6L19.6 13.6L19.6 17.6M9.1 3.6L4.4 6.4M14.4 6.7L9.6 9.4M14.4 10.6L9.6 13.4M19.6 13.6L14.9 16.4M19.6 17.6L14.9 20.4M4.4 10.3L9.6 13.4" {...stroke} />
    </Svg>
  )
}

// GetGround: its round mark, a roof cut in from below
export function GetGroundGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <path d="M6.9 17.6a7.5 7.5 0 1 1 10.2 0L12 12.8Z" {...stroke} />
    </Svg>
  )
}

// Garmin Connect: its soft triangle
export function GarminGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <path d="M10.3 5.6a2 2 0 0 1 3.4 0l6.3 11.1a2 2 0 0 1-1.7 3H5.7a2 2 0 0 1-1.7-3Z" {...stroke} />
    </Svg>
  )
}

// FotMob: its F, and the ball in it
export function FotMobGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <path d="M6.5 4.5h11v3.6h-7.4v11.4H6.5Z" {...stroke} />
      <circle cx="15" cy="13.2" r="1.9" {...stroke} />
    </Svg>
  )
}

// Practice: two blocks, a step up, as in its mark
export function PracticeGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <rect x="4.5" y="11.5" width="8" height="8" rx="2.5" {...stroke} />
      <rect x="11.5" y="4.5" width="8" height="8" rx="2.5" {...stroke} />
    </Svg>
  )
}

export const WORK_GLYPHS: Record<string, (p: GlyphProps) => React.JSX.Element> = {
  practice: PracticeGlyph,
  macro: MacroGlyph,
  ravelin: RavelinGlyph,
  scene: SceneGlyph,
  getground: GetGroundGlyph,
}

// The icon packs, by the app they're for
export const PACK_GLYPHS: Record<string, (p: GlyphProps) => React.JSX.Element> = {
  "garmin-icons": GarminGlyph,
  "fotmob-icons": FotMobGlyph,
}

export function MailGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" {...stroke} />
      <path d="m4.5 7 7.5 6 7.5-6" {...stroke} />
    </Svg>
  )
}

export function CalendarGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <rect x="4" y="5.5" width="16" height="14" rx="2.5" {...stroke} />
      <path d="M4 10h16M8.5 3.5v3M15.5 3.5v3" {...stroke} />
    </Svg>
  )
}

export function XGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <path d="M17.6 3.5h2.9l-6.4 7.3 7.5 9.7h-5.9l-4.6-6-5.3 6H2.9l6.8-7.8L2.5 3.5h6l4.2 5.5 4.9-5.5Zm-1 15.3h1.6L7.5 5.1H5.8l10.8 13.7Z" fill="currentColor" />
    </Svg>
  )
}

export function InstagramGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <rect x="4" y="4" width="16" height="16" rx="4.5" {...stroke} />
      <circle cx="12" cy="12" r="3.6" {...stroke} />
      <circle cx="16.6" cy="7.4" r="1" fill="currentColor" />
    </Svg>
  )
}

export function LinkedInGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <rect x="4" y="4" width="16" height="16" rx="3" {...stroke} />
      <path d="M8.5 10.5V16M8.5 7.9v.01M12 16v-5.5M12 13c0-1.6 1-2.6 2.3-2.6s2.2.9 2.2 2.6V16" {...stroke} />
    </Svg>
  )
}

export function GitHubGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <path
        d="M12 3.5a8.5 8.5 0 0 0-2.7 16.6c.4.1.6-.2.6-.4v-1.6c-2.4.5-2.9-1-2.9-1-.4-1-1-1.3-1-1.3-.8-.5.1-.5.1-.5.9.1 1.3.9 1.3.9.8 1.3 2 1 2.5.7.1-.6.3-1 .6-1.2-1.9-.2-3.9-1-3.9-4.2 0-.9.3-1.7.9-2.3-.1-.2-.4-1.1.1-2.3 0 0 .7-.2 2.3.9a8 8 0 0 1 4.2 0c1.6-1.1 2.3-.9 2.3-.9.5 1.2.2 2.1.1 2.3.6.6.9 1.4.9 2.3 0 3.3-2 4-3.9 4.2.3.3.6.8.6 1.6v2.4c0 .2.2.5.6.4A8.5 8.5 0 0 0 12 3.5Z"
        fill="currentColor"
      />
    </Svg>
  )
}

// Cosmos: its mark, six dots in a ring
export function CosmosGlyph({ className }: GlyphProps) {
  const dots = Array.from({ length: 6 }, (_, k) => {
    const a = ((k * 60 - 90) * Math.PI) / 180
    return [12 + 6.6 * Math.cos(a), 12 + 6.6 * Math.sin(a)]
  })
  return (
    <Svg className={className}>
      {dots.map(([x, y], k) => (
        <circle key={k} cx={x.toFixed(2)} cy={y.toFixed(2)} r="2.15" fill="currentColor" />
      ))}
    </Svg>
  )
}
