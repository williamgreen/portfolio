import { Metadata } from "next"
import Section from "@/components/site/section"
import { Row, Tile } from "@/components/site/row"
import {
  AgentationLogo,
  ClaudeLogo,
  ConceptsLogo,
  CosmosLogo,
  CraftLogo,
  FigmaLogo,
  IllustratorLogo,
  LinearLogo,
  NextLogo,
  SuperwhisperLogo,
  SupabaseLogo,
  ThingsLogo,
  VercelLogo,
} from "@/components/site/logos"

export const metadata: Metadata = {
  title: "Stack",
}

// The tools I use, by what they're for. Each is a name, a few words, a
// link and its logo. These are a starting point: edit, add and remove freely.
const STACK: {
  label: string
  tools: { name: string; detail: string; href: string; Logo: (p: { className?: string }) => React.JSX.Element }[]
}[] = [
  {
    label: "Design",
    tools: [
      { name: "Figma", detail: "Interface design", href: "https://www.figma.com/", Logo: FigmaLogo },
      { name: "Claude Design", detail: "Interface design", href: "https://www.anthropic.com/news/claude-design-anthropic-labs", Logo: ClaudeLogo },
      { name: "Adobe Illustrator", detail: "Iconography and illustration", href: "https://www.adobe.com/products/illustrator.html", Logo: IllustratorLogo },
      { name: "Concepts", detail: "Ideation", href: "https://concepts.app/", Logo: ConceptsLogo },
      { name: "Cosmos", detail: "Inspiration and references", href: "https://www.cosmos.so/", Logo: CosmosLogo },
    ],
  },
  {
    label: "Engineering",
    tools: [
      { name: "Claude Code", detail: "Writing code through conversation", href: "https://www.claude.com/product/claude-code", Logo: ClaudeLogo },
      { name: "Next.js", detail: "Websites and web apps", href: "https://nextjs.org/", Logo: NextLogo },
      { name: "Vercel", detail: "Hosting", href: "https://vercel.com/", Logo: VercelLogo },
      { name: "Supabase", detail: "Database and auth", href: "https://supabase.com/", Logo: SupabaseLogo },
      { name: "Superwhisper", detail: "Dictation", href: "https://superwhisper.com/", Logo: SuperwhisperLogo },
      { name: "Agentation", detail: "Feedback on UI for AI agents", href: "https://www.agentation.com/", Logo: AgentationLogo },
    ],
  },
  {
    label: "Organisation",
    tools: [
      { name: "Craft", detail: "Notes", href: "https://www.craft.do/", Logo: CraftLogo },
      { name: "Things", detail: "Task management", href: "https://culturedcode.com/things/", Logo: ThingsLogo },
      { name: "Linear", detail: "Organisation", href: "https://linear.app/", Logo: LinearLogo },
    ],
  },
]

// In the home page's frame: only the left column changes
export default function StackPage() {
  return (
    <>
      <p className="reveal mt-10 text-pretty leading-relaxed text-muted-foreground [--i:1]">
        Well made tools that I use to make things.
      </p>
      {STACK.map((group, i) => (
        <Section key={group.label} label={group.label} className={`[--i:${i + 2}]`}>
          {group.tools.map((tool) => (
            <Row
              key={tool.name}
              href={tool.href}
              title={tool.name}
              detail={tool.detail}
              tile={
                <Tile>
                  <tool.Logo />
                </Tile>
              }
            />
          ))}
        </Section>
      ))}
    </>
  )
}
