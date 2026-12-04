import { cn } from "@/lib/utils"

/*
 * An envelope whose flap opens when its parent with the `group` class is
 * hovered. It is drawn on lucide's 24-unit grid with the same 2-unit round
 * stroke, so it sits with the site's other icons. Closed, the flap lies
 * exactly over the pocket line; on hover it flips up, leaving the pocket
 * line behind and standing above the envelope.
 *
 * The V's ends sit on the rounded top corners, at 45 degrees round them,
 * and the flap hinges on the line between them (y = 6.586), so its ends
 * stay put on the corners all the way through the flip.
 */
const V = "M21.414 6.586 13.03 11.911a1.94 1.94 0 0 1-2.06 0L2.586 6.586"

export default function OpeningMailIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      // The open flap's tip just meets the top of the box: don't clip it
      className={cn("overflow-visible", className)}
    >
      <rect x="2" y="6" width="20" height="14" rx="2" />
      <path d={V} />
      <path
        d={V}
        className="origin-[12px_6.586px] [transform-box:view-box] transition-transform duration-300 group-hover:-scale-y-100 motion-reduce:transition-none"
      />
    </svg>
  )
}
