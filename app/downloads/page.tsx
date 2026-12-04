import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Metadata } from "next";
import BottomNavigation from "@/components/bottom-navigation";
import Breadcrumb from "@/components/breadcrumb";
import Footer from "@/components/footer";
import AnimateOnScroll from "@/components/animate-on-scroll";
import { Button } from "@/components/ui/button";
import DownloadCard from "@/components/download-card";

export const metadata: Metadata = {
  title: "Downloads",
};

export default function DownloadsPage() {
  return (
    <div className="min-h-screen bg-background text-foreground pb-24">
      <div className="max-w-2xl mx-auto px-6 py-12">
        <AnimateOnScroll loadOnMount={true}>
          <Breadcrumb
            items={[{ label: "Home", href: "/" }, { label: "Downloads" }]}
          />
        </AnimateOnScroll>

        <AnimateOnScroll loadOnMount={true}>
          <h1 className="font-medium mb-8">Some things I&apos;ve made</h1>
        </AnimateOnScroll>

        {/* Downloads List */}
        <AnimateOnScroll loadOnMount={true}>
          <div className="flex flex-col gap-3 mb-6">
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
              description="Alternative icons for the FotMob mobile app."
            />
            <DownloadCard
              href="https://willgreen.gumroad.com/l/voyager"
              image="/voyager-icons.png"
              title="Voyager Icons"
              description="Alternative icons for the Lemmy client, Voyager."
            />
          </div>
        </AnimateOnScroll>

        {/* Web Store Button */}
        <AnimateOnScroll loadOnMount={true}>
          <Link
            href="https://willgreen.gumroad.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" className="mb-12 bg-transparent">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="20 25 216 190"
                className="w-4 h-4 mr-2 text-current"
                focusable="false"
              >
                <g>
                  <path
                    d="M232,96a7.89,7.89,0,0,0-.3-2.2L217.35,43.6A16.07,16.07,0,0,0,202,32H54A16.07,16.07,0,0,0,38.65,43.6L24.31,93.8A7.89,7.89,0,0,0,24,96v16a40,40,0,0,0,16,32v64a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V144a40,40,0,0,0,16-32ZM54,48H202l11.42,40H42.61Zm50,56h48v8a24,24,0,0,1-48,0Zm-16,0v8a24,24,0,0,1-48,0v-8ZM200,208H56V151.2a40.57,40.57,0,0,0,8,.8,40,40,0,0,0,32-16,40,40,0,0,0,64,0,40,40,0,0,0,32,16,40.57,40.57,0,0,0,8-.8Zm-8-72a24,24,0,0,1-24-24v-8h48v8A24,24,0,0,1,192,136Z"
                    fill="currentColor"
                  ></path>
                </g>
              </svg>
              Web store
              <ArrowUpRight className="w-4 h-4 -ml-1 align-middle" />
            </Button>
          </Link>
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
