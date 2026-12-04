import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  Download,
  Mail,
  MailOpen,
  ShoppingBag,
  ArrowUpRight,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import BottomNavigation from "@/components/bottom-navigation";
import Footer from "@/components/footer";
import AnimateOnScroll from "@/components/animate-on-scroll";
import WorkCard from "@/components/work-card";
import DownloadCard from "@/components/download-card";
import { getWorkItems } from "@/lib/work";
import GithubContributions from "@/components/github-contributions";
import { GITHUB_USERNAME, getRecentContributions } from "@/lib/github";

export default async function HomePage() {
  const [workItems, contributions] = await Promise.all([
    getWorkItems(),
    getRecentContributions(14),
  ]);

  return (
    <div className="min-h-screen bg-background text-foreground pb-24">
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
              {/* Stays black on hover: it lifts off the page onto a soft
                  shadow and the envelope opens, then presses in when clicked */}
              <Button className="group bg-foreground text-background hover:bg-foreground hover:shadow-[0_8px_20px_-6px_rgba(0,0,0,0.45)] transition-[box-shadow,transform] duration-200 motion-safe:hover:-translate-y-0.5 motion-safe:active:translate-y-0 motion-safe:active:scale-[0.97]">
                <span className="relative mr-2 size-4" aria-hidden="true">
                  <Mail className="absolute inset-0 transition-opacity duration-200 group-hover:opacity-0" />
                  <MailOpen className="absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                </span>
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

        {/* Work Section */}
        <AnimateOnScroll loadOnMount={true}>
          <section className="mb-16">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-medium">Work</h2>
              <Link
                href="/work"
                className="group text-muted-foreground hover:text-foreground transition-colors duration-200 flex items-center gap-1"
              >
                All <ArrowRight className="w-4 h-4 inline transition-transform duration-200 motion-safe:group-hover:translate-x-1" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6">
              {workItems.slice(0, 4).map((item) => (
                <WorkCard key={item.slug} item={item} showFeatured />
              ))}
            </div>

            <Link
              href="https://drive.google.com/file/d/1pAY4fx0UXpjMMePJ3yLQc644Kt2k5cmE/view?usp=sharing"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="outline" className="bg-transparent">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="15 5 210 240"
                  className="w-4 h-4 mr-2 text-current"
                  focusable="false"
                >
                  <g>
                    <path d="M210.78,39.25l-130.25-23A16,16,0,0,0,62,29.23l-29.75,169a16,16,0,0,0,13,18.53l130.25,23h0a16,16,0,0,0,18.54-13l29.75-169A16,16,0,0,0,210.78,39.25ZM178.26,224h0L48,201,77.75,32,208,55ZM89.34,58.42a8,8,0,0,1,9.27-6.48l83,14.65a8,8,0,0,1-1.39,15.88,8.36,8.36,0,0,1-1.4-.12l-83-14.66A8,8,0,0,1,89.34,58.42ZM83.8,89.94a8,8,0,0,1,9.27-6.49l83,14.66A8,8,0,0,1,174.67,114a7.55,7.55,0,0,1-1.41-.13l-83-14.65A8,8,0,0,1,83.8,89.94Zm-5.55,31.51A8,8,0,0,1,87.52,115L129,122.29a8,8,0,0,1-1.38,15.88,8.27,8.27,0,0,1-1.4-.12l-41.5-7.33A8,8,0,0,1,78.25,121.45Z"></path>
                  </g>
                </svg>
                Read my CV
                <ArrowUpRight className="w-4 h-4 -ml-1 align-middle" />
              </Button>
            </Link>
          </section>
        </AnimateOnScroll>

        {/* Downloads Section */}
        <AnimateOnScroll loadOnMount={true}>
          <section className="mb-16">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-medium">Downloads</h2>
              <Link
                href="/downloads"
                className="group text-muted-foreground hover:text-foreground transition-colors duration-200 flex items-center gap-1"
              >
                All <ArrowRight className="w-4 h-4 inline transition-transform duration-200 motion-safe:group-hover:translate-x-1" />
              </Link>
            </div>

            <div className="flex flex-col gap-3">
              <DownloadCard
                href="https://willgreen.gumroad.com/l/garmin"
                image="/garmin-icons.png"
                title="Garmin Icons"
                description="Alternative icons for the Garmin Connect app."
              />
              <DownloadCard
                href="https://willgreen.gumroad.com/l/fotmob-icons"
                image="/fotmob-icons.png"
                title="FotMob Icons"
                description="Alternative icons for the FotMob app."
              />
            </div>

            <Link
              href="https://willgreen.gumroad.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="outline" className="mt-6 bg-transparent">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="20 25 216 190"
                  className="w-4 h-4 mr-2 text-current"
                  focusable="false"
                >
                  <g>
                    <path
                      d="M232,96a7.89,7.89,0,0,0-.3-2.2L217.35,43.6A16.07,16.07,0,0,0,202,32H54A16.07,16.07,0,0,0,38.65,43.6L24.31,93.8A7.89,7.89,0,0,0,24,96v16a40,40,0,0,0,16,32v64a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V144a40,40,0,0,0,16-32ZM54,48H202l11.42,40H42.61Zm50,56h48v8a24,24,0,0,1-48,0Zm-16,0v8a24,24,0,0,1-48,0v-8ZM200,208H56V151.2a40.57,40.57,0,0,0,8,.8,40,40,0,0,0,32-16,40,40,0,0,0,64,0,40,40,0,0,0,32,16,40.57,40.57,0,0,0,8,.8Zm-8-72a24,24,0,0,1-24-24v-8h48v8A24,24,0,0,1,192,136Z"
                      fill="currentColor"
                    ></path>
                  </g>
                </svg>
                Web store
                <ArrowUpRight className="w-4 h-4 -ml-1 align-middle" />
              </Button>
            </Link>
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
