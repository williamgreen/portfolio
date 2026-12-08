import Image from "next/image";
import Link from "next/link";
import { Calendar, Mail, ArrowUpRight, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import BottomNavigation from "@/components/bottom-navigation";
import Footer from "@/components/footer";
import AnimateOnScroll from "@/components/animate-on-scroll";
import GithubContributions from "@/components/github-contributions";
import { GITHUB_USERNAME, getRecentContributions } from "@/lib/github";

// The homepage around its Work section. The homepage puts its board of work
// and the free icon packs in that slot; the lab pages put their own ideas
// there, so each can be tried out in place.
export default async function HomeShell({
  work,
  above,
}: {
  work: React.ReactNode;
  // Shown above the page: the lab's switcher
  above?: React.ReactNode;
}) {
  const contributions = await getRecentContributions(14);

  return (
    // overflow-x-clip: some of the lab's ideas run the full width of the
    // window, which can be a scrollbar's width wider than the page. (The
    // homepage's own work stays inside the column.)
    <div className="min-h-screen bg-background text-foreground pb-24 overflow-x-clip">
      {above}
      <div className="max-w-2xl mx-auto px-6 py-12">
        {/* Profile Section */}
        <AnimateOnScroll loadOnMount={true}>
          <div className="flex items-center gap-4 mb-12">
            <div className="w-12 h-12 rounded-xl overflow-hidden bg-gray-200">
              <Image
                src="/profile-picture.jpg"
                alt="Will Green"
                width={48}
                height={48}
                className="w-full h-full object-cover"
              />
            </div>
            <div>
              <h1 className="font-medium">Will Green</h1>
              <p className="text-muted-foreground text-sm">Designer</p>
            </div>
            {contributions && (
              <GithubContributions
                days={contributions}
                username={GITHUB_USERNAME}
                className="ml-auto"
              />
            )}
          </div>
        </AnimateOnScroll>

        {/* Intro */}
        <AnimateOnScroll loadOnMount={true}>
          <div className="mb-8">
            <div className="space-y-4 text-muted-foreground leading-relaxed">
              <p>
                I'm Will, a designer based in Bristol, UK. I'm currently
                at{" "}
                <Link
                  href="https://www.ravelin.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-neutral-800 dark:text-neutral-200 font-medium underline decoration-dotted decoration-neutral-300 dark:decoration-neutral-600 underline-offset-[3px] hover:text-neutral-500 dark:hover:text-neutral-400 transition-colors duration-100"
                >
                  Ravelin
                </Link>, making software to help companies detect and prevent fraud.
                I'm also making{" "}
                <Link
                  href="https://usemacro.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-neutral-800 dark:text-neutral-200 font-medium underline decoration-dotted decoration-neutral-300 dark:decoration-neutral-600 underline-offset-[3px] hover:text-neutral-500 dark:hover:text-neutral-400 transition-colors duration-100"
                >
                  Macro
                </Link>{" "}
                and work part-time as a{" "}
                <Link
                  href="https://instagram.com/willgmoves"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-neutral-800 dark:text-neutral-200 font-medium underline decoration-dotted decoration-neutral-300 dark:decoration-neutral-600 underline-offset-[3px] hover:text-neutral-500 dark:hover:text-neutral-400 transition-colors duration-100"
                >
                  personal trainer
                </Link>.
              </p>
              <p>
                I am occasionally available for freelance work, so feel free to
                get in touch.
              </p>
            </div>
          </div>
        </AnimateOnScroll>

        {/* Action Buttons */}
        <AnimateOnScroll loadOnMount={true}>
          <div className="flex gap-3 mb-12">
            <Link href="/contact">
              {/* Lightens to dark grey on hover: main's 90% black was too
                  close to the resting colour to notice */}
              <Button className="bg-foreground text-background hover:bg-neutral-700">
                <Mail className="w-4 h-4 mr-2" />
                Get in touch
              </Button>
            </Link>
            <Link
              href="https://calendly.com/willgreen/15min?back=1"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="outline">
                <Calendar className="w-4 h-4 mr-2" />
                Schedule a call
                <ArrowUpRight className="w-4 h-4 -ml-1 align-middle" />
              </Button>
            </Link>
          </div>
        </AnimateOnScroll>

        {/* Elsewhere Section */}
        <AnimateOnScroll loadOnMount={true}>
          <section className="mb-16">
            <h2 className="font-medium mb-4">Elsewhere</h2>
            <div className="flex flex-wrap gap-4">
              <Link
                href="https://x.com/willtgr"
                target="_blank"
                rel="noopener noreferrer"
                className="group text-muted-foreground hover:text-foreground transition-colors duration-200 flex items-center gap-1"
              >
                X.com <ArrowUpRight className="w-4 h-4 inline transition-transform duration-200 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
              </Link>
              {/* Desktop only: on phones the GitHub widget in the header is
                  already a clear link to the profile */}
              <Link
                href="https://github.com/williamgreen"
                target="_blank"
                rel="noopener noreferrer"
                className="group text-muted-foreground hover:text-foreground transition-colors duration-200 hidden sm:flex items-center gap-1"
              >
                GitHub <ArrowUpRight className="w-4 h-4 inline transition-transform duration-200 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
              </Link>
              <Link
                href="https://instagram.com/willtg"
                target="_blank"
                rel="noopener noreferrer"
                className="group text-muted-foreground hover:text-foreground transition-colors duration-200 flex items-center gap-1"
              >
                Instagram <ArrowUpRight className="w-4 h-4 inline transition-transform duration-200 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
              </Link>
              <Link
                href="https://www.cosmos.so/willgreen"
                target="_blank"
                rel="noopener noreferrer"
                className="group text-muted-foreground hover:text-foreground transition-colors duration-200 flex items-center gap-1"
              >
                Cosmos <ArrowUpRight className="w-4 h-4 inline transition-transform duration-200 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
              </Link>
              <Link
                href="https://www.linkedin.com/in/williamanthonygreen/"
                target="_blank"
                rel="noopener noreferrer"
                className="group text-muted-foreground hover:text-foreground transition-colors duration-200 flex items-center gap-1"
              >
                LinkedIn <ArrowUpRight className="w-4 h-4 inline transition-transform duration-200 motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
              </Link>
            </div>
          </section>
        </AnimateOnScroll>

        {/* Work Section: the apps and case studies, and the free downloads */}
        <AnimateOnScroll loadOnMount={true}>
          <section id="work" className="mb-16 scroll-mt-28">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-medium">Work</h2>
              <Link
                href="/work"
                className="group text-muted-foreground hover:text-foreground transition-colors duration-200 flex items-center gap-1"
              >
                Case studies <ArrowRight className="w-4 h-4 inline transition-transform duration-200 motion-safe:group-hover:translate-x-1" />
              </Link>
            </div>

            {work}
          </section>
        </AnimateOnScroll>

        {/* Side-Project Graveyard Section */}
        <AnimateOnScroll loadOnMount={true}>
          <section className="mb-16">
            <h2 className="font-medium mb-4">Side-Project Graveyard</h2>

            <div className="space-y-2">
              {[
                {
                  project: "Pixelwork",
                  period: "2023-25",
                  url: "https://average-drop-983720.framer.app/",
                },
                {
                  project: "Candid",
                  period: "2020-21",
                  url: "https://charming-palmier-eaa8bd.netlify.app/",
                },
                {
                  project: "Bloom",
                  period: "2017-19",
                  url: "https://incredible-conkies-7e81fc.netlify.app/",
                },
              ].map((item, index) => (
                <Link
                  key={index}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <div className="flex justify-between items-center py-1 hover:bg-muted/50 transition-colors rounded px-2 -mx-2">
                    <div className="flex items-center gap-1">
                      <span className="text-foreground">{item.project}</span>
                      <ArrowUpRight className="w-3 h-3 text-muted-foreground inline" />
                    </div>
                    <div className="flex-1 mx-4 border-b border-dotted border-muted-foreground/30"></div>
                    <span className="text-sm text-muted-foreground tabular-nums">
                      {item.period}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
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
