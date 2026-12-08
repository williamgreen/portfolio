import Image from "next/image"
import Link from "next/link"
import { ArrowDown } from "lucide-react"
import type { WorkItem } from "@/lib/work"

export type IconPack = Pick<WorkItem, "slug" | "appName" | "title" | "icon" | "externalLink" | "price">

// The iOS icon shape, on a 100 x 100 box: the same path as the ios-app-icon
// mask in app/globals.css
const SQUIRCLE =
  "M65.605 0C75.509 0 80.461 0 84.926 1.474L85.791 1.685C91.611 3.804 96.196 8.389 98.315 14.209L98.526 15.074C100 19.539 100 24.491 100 34.395L100 65.605C100 75.509 100 80.461 98.526 84.926L98.315 85.791C96.196 91.611 91.611 96.196 85.791 98.315L84.926 98.526C80.461 100 75.509 100 65.605 100L34.395 100C24.491 100 19.539 100 15.074 98.526L14.209 98.315C8.389 96.196 3.804 91.611 1.685 85.791L1.474 84.926C0 80.461 0 75.509 0 65.605L0 34.395C0 24.491 0 19.539 1.474 15.074L1.685 14.209C3.804 8.389 8.389 3.804 14.209 1.685L15.074 1.474C19.539 0 24.491 0 34.395 0Z"

// The free icon packs, under the board in the Work section: each as an app
// icon on a home screen, with the app's name under it and a plain download
// link under that. A label says they're free, so nothing else has to.
export default function AppIcons({ packs }: { packs: IconPack[] }) {
  return (
    <div data-app-icons className="mt-10">
      {/* A small label with a dotted hairline running on to the column's
          edge, as the page's other lists have */}
      <div className="flex items-center gap-3">
        <h3 className="shrink-0 text-sm text-muted-foreground">Free app icons</h3>
        <div aria-hidden="true" className="flex-1 border-b border-dotted border-muted-foreground/30" />
      </div>

      {/* A row from the column's edge, like everything above it, each
          icon with its name and the link under it */}
      <ul className="mt-6 flex gap-6 min-[400px]:gap-8">
        {packs.map((pack) => {
          const name = pack.appName ?? pack.title
          return (
            <li key={pack.slug}>
              <Link
                href={pack.externalLink ?? "#"}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Download the ${name} icons (free)`}
                // A little room either side, so the focus ring doesn't touch
                // the words, taken back out of the row so the icon still
                // lines up with the column's edge. The ring is an outline: a
                // box-shadow ring with a gap leaves a faint grey seam in its
                // rounded corners.
                className="group -mx-2 flex flex-col items-start rounded-xl px-2 outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
              >
                {/* The icon, lifting a little under the pointer. Its shadow
                    is cast by a rounded square just inside the squircle, so
                    none of it shows past the curve. */}
                <span className="relative block h-14 w-14 transition-transform duration-200 ease-out sm:h-16 sm:w-16 motion-safe:group-hover:-translate-y-0.5">
                  <span
                    aria-hidden="true"
                    className="absolute inset-[3%] rounded-[24%] shadow-[0_1px_2px_rgb(0_0_0/0.1),0_4px_10px_-4px_rgb(0_0_0/0.25)]"
                  />
                  {pack.icon && (
                    <Image
                      src={pack.icon}
                      alt=""
                      fill
                      sizes="64px"
                      draggable={false}
                      className="ios-app-icon object-cover"
                    />
                  )}
                  {/* A hairline just inside the edge, following the curve:
                      a 2px line along the squircle, its outer half cut off
                      by the same mask as the icon */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 100 100"
                    className="ios-app-icon absolute inset-0 h-full w-full text-black/10 dark:text-white/15"
                  >
                    <path d={SQUIRCLE} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                  </svg>
                </span>
                <span className="mt-3 text-sm">{name}</span>
                <span className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground transition-colors duration-200 group-hover:text-foreground">
                  Download
                  {/* Left off on the smallest phones, where three of them in
                      a row would run into each other */}
                  <ArrowDown
                    aria-hidden="true"
                    className="h-3.5 w-3.5 transition-transform duration-200 max-[359px]:hidden motion-safe:group-hover:translate-y-0.5"
                  />
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
