"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Github } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ContributionDay } from "@/lib/github";

const LEVEL_CLASSES: Record<ContributionDay["level"], string> = {
  0: "bg-neutral-200 dark:bg-neutral-800",
  1: "bg-green-300 dark:bg-green-900",
  2: "bg-green-400 dark:bg-green-700",
  3: "bg-green-500 dark:bg-green-600",
  4: "bg-green-700 dark:bg-green-500",
};

const STAGGER_MS = 25;
// Phones show fewer days, so the bars can match the width of the short
// "GitHub" label beneath them without getting too thin
const MOBILE_DAYS = 10;

function formatDay(date: string) {
  // Dates are calendar days, so read and print them in UTC to avoid shifting
  // a day in the visitor's own time zone.
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function plural(count: number) {
  return `${count} contribution${count === 1 ? "" : "s"}`;
}

interface GithubContributionsProps {
  days: ContributionDay[];
  username: string;
  className?: string;
}

export default function GithubContributions({ days, username, className }: GithubContributionsProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const [animate, setAnimate] = useState(true);
  const barsRef = useRef<HTMLDivElement>(null);

  const total = days.reduce((sum, day) => sum + day.count, 0);

  // Grow the bars in, one after another, once the page has mounted
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setAnimate(!reduce);
    const timer = setTimeout(() => setShown(true), reduce ? 0 : 250);
    return () => clearTimeout(timer);
  }, []);

  // Keep the last day's text in place while it fades back out
  const lastHovered = useRef<number | null>(null);
  if (hovered !== null) lastHovered.current = hovered;
  const shownDay = lastHovered.current === null ? null : days[lastHovered.current];
  const open = hovered !== null;
  const tipLeft = lastHovered.current === null ? 0 : lastHovered.current * 13 + 4.5;

  return (
    <a
      href={`https://github.com/${username}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${plural(total)} on GitHub in the last ${days.length} days. Open GitHub profile.`}
      onMouseLeave={() => setHovered(null)}
      className={cn(
        // No card chrome at rest so it doesn't compete with the name; a soft
        // background appears on hover to show it's clickable. The negative
        // margins cancel the padding, so the content lines up with the text
        // beside it while the hover background still has room to breathe.
        "group relative -my-2 -mx-2.5 block shrink-0 rounded-lg px-2.5 py-2",
        // Hover styles only where a pointer can hover, so they don't stick on
        // after a tap on a phone; taps get a brief pressed state instead
        "transition-colors duration-200 [@media(hover:hover)]:hover:bg-muted/70 active:bg-muted/70",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      {/* Desktop: sized by the bars alone (the caption takes no width of its
          own), so the caption changing on hover never resizes the widget.
          Phones: the other way round, so the bars stretch to exactly the width
          of the "GitHub" label. */}
      <div className="w-fit">
        {/* Same line box as the name (16px on 24px): the bars stand on its
            baseline and are as tall as Inter's capitals, so they line up with
            the top and bottom of "Will Green" */}
        <div
          className="flex h-6 items-baseline text-base font-medium leading-6"
          onPointerMove={(e) => {
            // Mouse only: on a touchscreen a tap should go straight to GitHub
            if (e.pointerType !== "mouse") return;
            // Work out the day from the pointer's position across the whole
            // row, so the gaps between bars and the space above them count too
            const bars = barsRef.current;
            if (!bars) return;
            const rect = bars.getBoundingClientRect();
            const gap = parseFloat(getComputedStyle(bars).columnGap) || 0;
            const slot = (rect.width + gap) / days.length;
            const i = Math.floor((e.clientX - rect.left + gap / 2) / slot);
            setHovered(Math.min(Math.max(i, 0), days.length - 1));
          }}
        >
          <span aria-hidden="true">&#8203;</span>
          <div className="relative ml-auto max-sm:w-0 max-sm:min-w-full">
          {/* The day pointed at, in a tooltip above its bar */}
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute bottom-full mb-2.5 -translate-x-1/2 transition-opacity duration-150 max-sm:hidden",
              open ? "opacity-100" : "opacity-0",
            )}
            style={{ left: tipLeft, transition: "left 120ms ease-out, opacity 150ms" }}
          >
            {shownDay && (
              <div className="whitespace-nowrap rounded-lg bg-neutral-900 px-2.5 py-1.5 text-[13px] leading-[18px] text-white shadow-[0_4px_12px_-4px_rgb(0_0_0/0.3)] dark:bg-neutral-100 dark:text-neutral-900">
                <div className="font-medium">{formatDay(shownDay.date)}</div>
                <div className="text-neutral-400 dark:text-neutral-500">
                  {shownDay.count === 0 ? "No contributions" : plural(shownDay.count)}
                </div>
              </div>
            )}
          </div>
          <div
            ref={barsRef}
            aria-hidden="true"
            className="flex items-baseline gap-[2px] max-sm:w-full sm:gap-[4px] opacity-60 saturate-50 transition-[opacity,filter] duration-300 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-hover:saturate-100 group-focus-visible:opacity-100 group-focus-visible:saturate-100"
          >
            {days.map((day, i) => {
              const distance = hovered === null ? Infinity : Math.abs(i - hovered);
              const scale = !shown ? 0 : distance === 0 ? 0.6 : distance === 1 ? 0.8 : 1;
              return (
                <div
                  key={day.date}
                  className={cn(
                    // On phones the bars share out the label's width between
                    // them; on desktop they're a fixed width, wide enough
                    // together for the longest caption beneath them
                    "h-[0.727em] rounded-[2px] max-sm:min-w-0 max-sm:flex-1 sm:w-[9px]",
                    i < days.length - MOBILE_DAYS && "max-sm:hidden",
                    LEVEL_CLASSES[day.level],
                  )}
                  style={{
                    transform: `scaleY(${scale})`,
                    transformOrigin: "bottom",
                    opacity: shown ? 1 : 0,
                    transition: animate
                      ? `transform ${hovered === null && shown ? 400 : 150}ms cubic-bezier(0.34, 1.56, 0.64, 1) ${
                          hovered === null ? i * STAGGER_MS : 0
                        }ms, opacity 300ms ${i * STAGGER_MS}ms`
                      : undefined,
                  }}
                />
              );
            })}
          </div>
          </div>
        </div>

        {/* Same style and line box as "Designer" (14px on 20px), so the two
            share a baseline. Hovering a bar shows that day in a tooltip above
            it. */}
        <div className="relative text-sm leading-5 text-muted-foreground whitespace-nowrap sm:w-0 sm:min-w-full">
          {/* Phones: no hover, so just make it clear a tap opens GitHub */}
          <div className="flex h-5 items-baseline sm:hidden">
            <span aria-hidden="true">&#8203;</span>
            <span className="flex items-baseline gap-1">
              <Github className="h-3.5 w-3.5 shrink-0 self-center" aria-hidden="true" />
              GitHub
              <ArrowUpRight className="-ml-0.5 h-3.5 w-3.5 shrink-0 self-center" aria-hidden="true" />
            </span>
          </div>
          <div className="hidden h-5 items-baseline sm:flex">
            <span aria-hidden="true">&#8203;</span>
            <span className="flex items-baseline gap-1">
              <Github className="h-3.5 w-3.5 shrink-0 self-center" aria-hidden="true" />
              {plural(total)}
            </span>
            {/* How many days; pointed at, an arrow out to GitHub */}
            <span className="relative ml-auto pl-2">
              <span className="transition-opacity duration-150 [@media(hover:hover)]:group-hover:opacity-0">
                {days.length}d
              </span>
              <ArrowUpRight
                aria-hidden="true"
                className="absolute right-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-foreground opacity-0 transition-opacity duration-150 [@media(hover:hover)]:group-hover:opacity-100"
              />
            </span>
          </div>
        </div>
      </div>
    </a>
  );
}
