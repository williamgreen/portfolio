import { Metadata } from "next";
import BottomNavigation from "@/components/bottom-navigation";
import Breadcrumb from "@/components/breadcrumb";
import Footer from "@/components/footer";
import AnimateOnScroll from "@/components/animate-on-scroll";
import CaseStudyCard from "@/components/work/case-study-card";
import { getCaseStudies } from "@/lib/work";

export const metadata: Metadata = {
  title: "Case studies",
};

// The homepage deals out all the work; this is just the case studies, the
// work with a write-up here
export default async function WorkPage() {
  const caseStudies = await getCaseStudies();

  return (
    <div className="min-h-screen bg-background text-foreground pb-24">
      <div className="max-w-2xl mx-auto px-6 py-12">
        {/* Breadcrumb */}
        <AnimateOnScroll loadOnMount={true}>
          <Breadcrumb
            items={[{ label: "Home", href: "/" }, { label: "Case studies" }]}
          />
        </AnimateOnScroll>

        {/* Header */}
        <AnimateOnScroll loadOnMount={true}>
          <div className="mb-8">
            <h1 className="font-medium">Case studies</h1>
            <p className="text-muted-foreground">
              A closer look at some of the products I&apos;ve worked on.
            </p>
          </div>
        </AnimateOnScroll>

        {/* Case studies */}
        <AnimateOnScroll loadOnMount={true}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-10 mb-16">
            {caseStudies.map(({ body: _body, ...item }, i) => (
              <CaseStudyCard key={item.slug} item={item} priority={i < 2} />
            ))}
          </div>
        </AnimateOnScroll>

        {/* Footer */}
        <AnimateOnScroll loadOnMount={true}>
          <Footer />
        </AnimateOnScroll>
      </div>

      <BottomNavigation />
    </div>
  );
}
