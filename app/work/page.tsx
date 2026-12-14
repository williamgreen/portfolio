import { Metadata } from "next"
import PageShell from "@/components/site/page-shell"
import PageTitle from "@/components/site/page-title"
import WorkCard from "@/components/work/work-card"
import { getCaseStudies } from "@/lib/work"

export const metadata: Metadata = {
  title: "Case studies",
}

// The work with a write-up here
export default async function WorkPage() {
  const caseStudies = await getCaseStudies()

  return (
    <PageShell>
      <PageTitle title="Case studies">A closer look at some of the products I&apos;ve worked on.</PageTitle>
      <div className="reveal mt-10 grid grid-cols-1 gap-x-8 gap-y-10 sm:grid-cols-2 [--i:2]">
        {caseStudies.map(({ body: _body, ...item }, i) => (
          <WorkCard key={item.slug} item={item} priority={i < 2} />
        ))}
      </div>
    </PageShell>
  )
}
