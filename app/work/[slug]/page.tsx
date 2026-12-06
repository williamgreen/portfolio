import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Metadata } from "next";
import { Button } from "@/components/ui/button";
import BottomNavigation from "@/components/bottom-navigation";
import Breadcrumb from "@/components/breadcrumb";
import Footer from "@/components/footer";
import AnimateOnScroll from "@/components/animate-on-scroll";
import MarkdownContent from "@/components/markdown-content";
import CaseStudyCard from "@/components/work/case-study-card";
import { getCaseStudies, getWorkItem, getWorkItems } from "@/lib/work";
import { notFound } from "next/navigation";

export async function generateStaticParams() {
  const workItems = await getWorkItems();
  return workItems
    .filter((item) => !item.externalLink)
    .map((item) => ({
      slug: item.slug,
    }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const workItem = await getWorkItem(slug);

  if (!workItem) {
    return {
      title: "Work",
    };
  }

  return {
    title: workItem.company,
  };
}

export default async function WorkItemPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const work = await getWorkItem(slug);
  const caseStudies = await getCaseStudies();

  if (!work) {
    notFound();
  }

  // The other case studies, for "More work"
  const otherWorkItems = caseStudies
    .filter((item) => item.slug !== slug)
    .slice(0, 2);

  return (
    <div className="min-h-screen bg-background text-foreground pb-24">
      <div className="max-w-2xl mx-auto px-6 py-12">
        {/* Breadcrumb */}
        <AnimateOnScroll loadOnMount={true}>
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Case studies", href: "/work" },
              { label: work.title },
            ]}
          />
        </AnimateOnScroll>

        {/* Header */}
        <AnimateOnScroll loadOnMount={true}>
          <div className="mb-8">
            <h1 className="font-medium">{work.title}</h1>
            <p className="text-muted-foreground">{work.subtitle}</p>
          </div>
        </AnimateOnScroll>

        {/* Details Grid */}
        <AnimateOnScroll loadOnMount={true}>
          <dl
            className="grid gap-x-6 gap-y-2 mb-8 text-sm"
            style={{ gridTemplateColumns: "auto 1fr" }}
          >
            <dt className="text-muted-foreground">Company</dt>
            <dd>{work.company}</dd>

            <dt className="text-muted-foreground">Year</dt>
            <dd className="tabular-nums">{work.year}</dd>
          </dl>
        </AnimateOnScroll>

        {/* Website Button */}
        {work.websiteLink && (
          <AnimateOnScroll loadOnMount={true}>
            <Link
              href={work.websiteLink}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="outline" className="mb-12 bg-transparent">
                Website
                <ArrowUpRight className="w-4 h-4 -ml-1 align-middle" />
              </Button>
            </Link>
          </AnimateOnScroll>
        )}

        {/* Cover Image */}
        {work.coverImage && (
          <AnimateOnScroll loadOnMount={true}>
            <div className="mb-12 rounded-2xl overflow-hidden bg-muted/50">
              <Image
                src={work.coverImage.src}
                alt={work.coverImage.alt || work.title}
                width={work.coverImage.width}
                height={work.coverImage.height}
                className="w-full h-auto"
              />
            </div>
          </AnimateOnScroll>
        )}

        {/* Body Content */}
        <AnimateOnScroll loadOnMount={true}>
          <div className="mb-16">
            {work.body ? (
              <MarkdownContent content={work.body} />
            ) : (
              <p className="text-muted-foreground">
                No content available for this work item.
              </p>
            )}
          </div>
        </AnimateOnScroll>

        {/* More work section */}
        {otherWorkItems.length > 0 && (
          <AnimateOnScroll loadOnMount={true}>
            <section className="mb-16">
              <h2 className="font-medium mb-4">More case studies</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-10">
                {otherWorkItems.map(({ body: _body, ...item }) => (
                  <CaseStudyCard key={item.slug} item={item} />
                ))}
              </div>
            </section>
          </AnimateOnScroll>
        )}

        {/* Footer */}
        <AnimateOnScroll loadOnMount={true}>
          <Footer />
        </AnimateOnScroll>
      </div>

      <BottomNavigation />
    </div>
  );
}
