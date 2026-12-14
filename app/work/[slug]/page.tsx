import Image from "next/image"
import Link from "next/link"
import { Metadata } from "next"
import { notFound } from "next/navigation"
import PageShell from "@/components/site/page-shell"
import PageTitle from "@/components/site/page-title"
import Section from "@/components/site/section"
import MarkdownContent from "@/components/markdown-content"
import WorkCard from "@/components/work/work-card"
import { getCaseStudies, getWorkItem, getWorkItems } from "@/lib/work"

export async function generateStaticParams() {
  const workItems = await getWorkItems()
  return workItems.filter((item) => !item.externalLink).map((item) => ({ slug: item.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const workItem = await getWorkItem(slug)
  return { title: workItem ? workItem.company : "Work" }
}

export default async function WorkItemPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const work = await getWorkItem(slug)
  if (!work) notFound()

  // The other case studies, for the foot of the page
  const others = (await getCaseStudies()).filter((item) => item.slug !== slug).slice(0, 2)

  return (
    <PageShell>
      <PageTitle title={work.title}>
        <p>
          {work.subtitle.replace(/\.$/, "")}
          <span className="px-1.5">·</span>
          <span className="tabular-nums">{work.year}</span>
          {work.websiteLink && (
            <>
              <span className="px-1.5">·</span>
              <Link href={work.websiteLink} target="_blank" rel="noopener noreferrer" className="link-quiet">
                Website ↗
              </Link>
            </>
          )}
        </p>
      </PageTitle>

      {work.coverImage && (
        <div className="reveal mt-10 overflow-hidden rounded-[18px] bg-neutral-100 [--i:2] dark:bg-neutral-900">
          <Image
            src={work.coverImage.src}
            alt={work.coverImage.alt || work.title}
            width={work.coverImage.width}
            height={work.coverImage.height}
            priority
            className="h-auto w-full"
          />
        </div>
      )}

      <div className="reveal mt-10 max-w-[560px] [--i:3]">
        {work.body ? (
          <MarkdownContent content={work.body} />
        ) : (
          <p className="text-muted-foreground">More on this soon.</p>
        )}
      </div>

      {others.length > 0 && (
        <Section label="More case studies" className="mt-16">
          <div className="grid grid-cols-1 gap-x-8 gap-y-10 px-3 sm:grid-cols-2">
            {others.map(({ body: _body, ...item }) => (
              <WorkCard key={item.slug} item={item} />
            ))}
          </div>
        </Section>
      )}
    </PageShell>
  )
}
