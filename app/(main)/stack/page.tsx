import { Metadata } from "next"
import Section from "@/components/site/section"
import { Row, Tile } from "@/components/site/row"

export const metadata: Metadata = {
  title: "Stack",
}

// The tools I use, by what they're for. Each is a name, a few words and a
// link. These are a starting point: edit, add and remove freely.
const STACK: { label: string; tools: { name: string; detail: string; href: string }[] }[] = [
  {
    label: "Design",
    tools: [
      { name: "Figma", detail: "Interface design", href: "https://www.figma.com/" },
      { name: "Cosmos", detail: "Inspiration and references", href: "https://www.cosmos.so/" },
    ],
  },
  {
    label: "Build",
    tools: [
      { name: "Claude Code", detail: "Writing code through conversation", href: "https://www.claude.com/product/claude-code" },
      { name: "Next.js", detail: "Websites and web apps", href: "https://nextjs.org/" },
      { name: "Vercel", detail: "Hosting", href: "https://vercel.com/" },
    ],
  },
]

// In the home page's frame: only the left column changes
export default function StackPage() {
  return (
    <>
      <p className="reveal mt-10 text-pretty leading-relaxed text-muted-foreground [--i:1]">
        The tools I use to design and build things.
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
                  <span className="text-[13px] font-medium">{tool.name[0]}</span>
                </Tile>
              }
            />
          ))}
        </Section>
      ))}
    </>
  )
}
