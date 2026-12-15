"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ContributionDay } from "@/lib/github";

const LEVEL_CLASSES: Record<ContributionDay["level"], string> = {
  0: "bg-neutral-200 dark:bg-neutral-800",
  1: "bg-green-300 dark:bg-green-900",
  2: "bg-green-400 dark:bg-green-700",
  3: "bg-green-500 dark:bg-green-600",
  4: "bg-green-700 dark:bg-green-500",
};

const STAGGER_MS = 18;

function formatDay(date: string) {
  // Dates are calendar days, so read and print them in UTC to avoid shifting
  // a day in the visitor's own time zone.
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

const plural = (count: number) => `${count.toLocaleString("en-GB")} contribution${count === 1 ? "" : "s"}`;

// What I've pushed to GitHub lately, the width of the column it's in: a bar
// for each day (pointed at, a bar shows its day above it), then the last few
// weeks' total and this year's. The whole thing opens GitHub; pointed at,
// the first total says so.
export default function GithubContributions({
  days,
  thisYear,
  username,
  className,
}: {
  days: ContributionDay[];
  thisYear: number;
  username: string;
  className?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const [animate, setAnimate] = useState(true);
  const barsRef = useRef<HTMLDivElement>(null);
  const total = days.reduce((sum, day) => sum + day.count, 0);

  // Grow the bars in, one after another, once the page has mounted
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setAnimate(!reduce);
    const timer = setTimeout(() => setShown(true), reduce ? 0 : 300);
    return () => clearTimeout(timer);
  }, []);

  // Keep the last day's text in place while it fades back out
  const lastHovered = useRef<number | null>(null);
  if (hovered !== null) lastHovered.current = hovered;
  const shownDay = lastHovered.current === null ? null : days[lastHovered.current];
  const open = hovered !== null;
  // Where the tip sits: over the middle of its bar, as a share of the row
  const tipLeft = lastHovered.current === null ? 0 : ((lastHovered.current + 0.5) / days.length) * 100;

  return (
    <a
      href={`https://github.com/${username}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${plural(total)} on GitHub in the last ${days.length} days, ${plural(thisYear)} this year. Open GitHub profile.`}
      onMouseLeave={() => setHovered(null)}
      className={cn(
        "group relative -mx-2.5 block rounded-[12px] px-2.5 py-2.5",
        "transition-colors duration-200 [@media(hover:hover)]:hover:bg-neutral-100/80 active:bg-neutral-100/80 dark:[@media(hover:hover)]:hover:bg-neutral-900",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <div
        className="relative"
        onPointerMove={(e) => {
          // Mouse only: on a touchscreen a tap should go straight to GitHub
          if (e.pointerType !== "mouse") return;
          const rect = barsRef.current?.getBoundingClientRect();
          if (!rect) return;
          const i = Math.floor(((e.clientX - rect.left) / rect.width) * days.length);
          setHovered(Math.min(Math.max(i, 0), days.length - 1));
        }}
      >
        {/* The day pointed at, in a tip above its bar */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute bottom-full z-10 mb-2 -translate-x-1/2 transition-opacity duration-150",
            open ? "opacity-100" : "opacity-0",
          )}
          style={{ left: `${tipLeft}%`, transition: "left 120ms ease-out, opacity 150ms" }}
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
        <div ref={barsRef} aria-hidden="true" className="flex h-5 items-end gap-[3px]">
          {days.map((day, i) => {
            const distance = hovered === null ? Infinity : Math.abs(i - hovered);
            const scale = !shown ? 0 : distance === 0 ? 0.6 : distance === 1 ? 0.8 : 1;
            return (
              <div
                key={day.date}
                className={cn("h-full min-w-0 flex-1 rounded-[2px]", LEVEL_CLASSES[day.level])}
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

      <dl className="mt-2.5 text-sm leading-5 text-muted-foreground">
        <div className="flex items-baseline justify-between gap-3 pb-2.5">
          <dt>Last {days.length} days</dt>
          {/* The total; pointed at, it becomes the way out to GitHub */}
          <dd className="relative tabular-nums">
            <span className="transition-opacity duration-150 [@media(hover:hover)]:group-hover:opacity-0">
              {plural(total)}
            </span>
            <span className="absolute inset-y-0 right-0 flex items-center gap-0.5 whitespace-nowrap text-foreground opacity-0 transition-opacity duration-150 [@media(hover:hover)]:group-hover:opacity-100">
              GitHub
              <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
            </span>
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-t border-dashed border-neutral-200 pt-2.5 dark:border-neutral-800">
          <dt>This year</dt>
          <dd className="tabular-nums">{plural(thisYear)}</dd>
        </div>
      </dl>
    </a>
  );
}
