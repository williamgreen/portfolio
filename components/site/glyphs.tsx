// Small marks for the tiles beside each line: an abstract one for each piece
// of work, and the services I'm on. Drawn on a 24px grid, in the text colour.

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
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className={className}>
      {children}
    </svg>
  )
}

// Macro: a day's calories, most of the way round
export function MacroGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <circle cx="12" cy="12" r="7.5" {...stroke} opacity="0.25" />
      <path d="M12 4.5a7.5 7.5 0 1 1-7.5 7.5" {...stroke} />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </Svg>
  )
}

// Ravelin: a shield, with a line of signal across it
export function RavelinGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <path d="M12 3.5 18.5 6v5.2c0 4.1-2.7 7.4-6.5 9.3-3.8-1.9-6.5-5.2-6.5-9.3V6L12 3.5Z" {...stroke} />
      <path d="m8.5 12.5 1.8-2.2 2.2 3 1.8-2.3 1.2 1.5" {...stroke} />
    </Svg>
  )
}

// Scene: a sound, live
export function SceneGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <path d="M5 10.5v3M8.5 8v8M12 5v14M15.5 8.5v7M19 10.5v3" {...stroke} />
    </Svg>
  )
}

// GetGround: blocks of property, stacked
export function GetGroundGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <path d="M4.5 19.5h15" {...stroke} />
      <rect x="6" y="11" width="5" height="8.5" rx="1" {...stroke} />
      <rect x="13" y="6" width="5" height="13.5" rx="1" {...stroke} />
      <path d="M15.5 9.5v.01M15.5 13v.01M8.5 14.5v.01" {...stroke} strokeWidth={2} />
    </Svg>
  )
}

export const WORK_GLYPHS: Record<string, (p: GlyphProps) => React.JSX.Element> = {
  macro: MacroGlyph,
  ravelin: RavelinGlyph,
  scene: SceneGlyph,
  getground: GetGroundGlyph,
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

// Cosmos: a spark
export function CosmosGlyph({ className }: GlyphProps) {
  return (
    <Svg className={className}>
      <path d="M12 3.5c.5 4.6 3.9 8 8.5 8.5-4.6.5-8 3.9-8.5 8.5-.5-4.6-3.9-8-8.5-8.5 4.6-.5 8-3.9 8.5-8.5Z" fill="currentColor" />
    </Svg>
  )
}

// A free icon pack, before it's anything in particular: the lines an app
// icon is drawn to. The same for every pack.
export function BlueprintIcon({ className }: GlyphProps) {
  const line = { fill: "none", stroke: "currentColor", strokeWidth: 0.6 }
  return (
    <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true" className={className}>
      <path
        d="M26.2 0.5c4 0 6 0 7.8.6a8 8 0 0 1 4.9 4.9c.6 1.8.6 3.8.6 7.8v12.4c0 4 0 6-.6 7.8a8 8 0 0 1-4.9 4.9c-1.8.6-3.8.6-7.8.6H13.8c-4 0-6 0-7.8-.6a8 8 0 0 1-4.9-4.9C.5 32.2.5 30.2.5 26.2V13.8c0-4 0-6 .6-7.8A8 8 0 0 1 6 1.1C7.8.5 9.8.5 13.8.5h12.4Z"
        {...line}
        strokeWidth={0.8}
      />
      <path d="M0.5 0.5 39.5 39.5M39.5 0.5 0.5 39.5M20 0.5v39M0.5 20h39" {...line} opacity="0.55" />
      <circle cx="20" cy="20" r="7.2" {...line} />
      <circle cx="20" cy="20" r="14.4" {...line} />
      <rect x="7.4" y="7.4" width="25.2" height="25.2" rx="0.5" {...line} opacity="0.55" />
    </svg>
  )
}
