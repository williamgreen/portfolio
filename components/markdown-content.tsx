import Image from "next/image"
import Link from "next/link"
import ReactMarkdown from "react-markdown"

interface MarkdownContentProps {
  content: string
}

const headingClass = "font-medium text-foreground mt-10 mb-3 first:mt-0"

export default function MarkdownContent({ content }: MarkdownContentProps) {
  if (!content) return null

  return (
    <div className="text-muted-foreground leading-relaxed">
      <ReactMarkdown
        components={{
          p: ({ children }) => <p className="mb-4">{children}</p>,
          h1: ({ children }) => <h2 className={headingClass}>{children}</h2>,
          h2: ({ children }) => <h2 className={headingClass}>{children}</h2>,
          h3: ({ children }) => <h3 className={headingClass}>{children}</h3>,
          ul: ({ children }) => <ul className="list-disc pl-5 mb-4 space-y-1">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 mb-4 space-y-1">{children}</ol>,
          li: ({ children }) => <li>{children}</li>,
          strong: ({ children }) => <strong className="font-medium text-foreground">{children}</strong>,
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-border pl-4 my-6">{children}</blockquote>
          ),
          a: ({ href, children }) => (
            <Link
              href={href || "#"}
              className="text-foreground font-medium underline hover:no-underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              {children}
            </Link>
          ),
          img: ({ src, alt }) => {
            if (!src || typeof src !== "string") return null
            return (
              <div className="my-8">
                <Image src={src} alt={alt || ""} width={1200} height={800} className="rounded-lg w-full h-auto" />
              </div>
            )
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}
