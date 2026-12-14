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

// Phones show the last fortnight; wider screens the whole month
const PHONE_DAYS = 14;
const STAGGER_MS = 14;

function formatDay(date: string) {
  // Calendar days: read and print in UTC, so none shifts a day in the
  // visitor's own time zone
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

function plural(count: number) {
  return `${count} contribution${count === 1 ? "" : "s"}`;
}

// The last month on GitHub: a thin bar a day, coloured by how much I pushed.
// Pointing at a day shows it in a tooltip above the bars; the whole thing
// links to the profile, which the arrow in its caption says.
export default function GithubContributions({
  days,
  username,
  className,
}: {
  days: ContributionDay[];
  username: string;
  className?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const [animate, setAnimate] = useState(true);
  const barsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setAnimate(!reduce);
    const t = setTimeout(() => setShown(true), reduce ? 0 : 200);
    return () => clearTimeout(t);
  }, []);

  // Keep the last day in the tooltip while it fades out
  const lastHovered = useRef<number | null>(null);
  if (hovered !== null) lastHovered.current = hovered;
  const tipIndex = lastHovered.current;
  const tipDay = tipIndex === null ? null : days[tipIndex];

  const month = days.reduce((sum, d) => sum + d.count, 0);
  const fortnight = days.slice(-PHONE_DAYS).reduce((sum, d) => sum + d.count, 0);

  // The tooltip's place along the bars, as a share of their width
  const tipAt = tipIndex === null ? 0 : (tipIndex + 0.5) / days.length;

  return (
    <a
      href={`https://github.com/${username}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${plural(month)} on GitHub in the last ${days.length} days. Open GitHub profile.`}
      onMouseLeave={() => setHovered(null)}
      className={cn(
        "group relative -m-2 block shrink-0 rounded-[10px] p-2",
        "transition-colors duration-150 [@media(hover:hover)]:hover:bg-neutral-100/80 active:bg-neutral-100",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      {/* The bars, as tall as the name's capitals and standing on its
          baseline */}
      <div
        className="relative flex h-6 items-center"
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse") return;
          const bars = barsRef.current;
          if (!bars) return;
          const rect = bars.getBoundingClientRect();
          const i = Math.floor(((e.clientX - rect.left) / rect.width) * days.length);
          setHovered(Math.min(Math.max(i, 0), days.length - 1));
        }}
      >
        <div
          ref={barsRef}
          aria-hidden="true"
          className="ml-auto flex w-[120px] items-end gap-[2px] sm:w-[178px]"
        >
          {days.map((day, i) => (
            <div
              key={day.date}
              className={cn(
                "h-[11px] min-w-0 flex-1 rounded-[1.5px] transition-opacity duration-150",
                i < days.length - PHONE_DAYS && "max-sm:hidden",
                LEVEL_CLASSES[day.level],
                hovered !== null && hovered !== i && "opacity-40",
              )}
              style={{
                transform: shown ? "scaleY(1)" : "scaleY(0)",
                transformOrigin: "bottom",
                transition: animate
                  ? `transform 450ms cubic-bezier(0.34, 1.56, 0.64, 1) ${i * STAGGER_MS}ms, opacity 150ms`
                  : undefined,
              }}
            />
          ))}
        </div>

        {/* The day pointed at, above the bars */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute bottom-full right-0 mb-1.5 w-[178px] transition-opacity duration-150",
            hovered !== null ? "opacity-100" : "opacity-0",
          )}
        >
          <div
            className="absolute bottom-0 -translate-x-1/2 transition-[left] duration-100 ease-out"
            style={{ left: `${tipAt * 100}%` }}
          >
            <div className="whitespace-nowrap rounded-md bg-foreground px-2 py-1 text-[12px] leading-4 text-background shadow-sm">
              {tipDay && (
                <>
                  <span className="opacity-60">{formatDay(tipDay.date)}</span>
                  <span className="pl-1.5 tabular-nums">{tipDay.count}</span>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* The caption: what the bars add up to, and where a click goes */}
      <div className="flex h-5 items-center justify-end gap-1 text-[13px] leading-5 text-muted-foreground transition-colors duration-150 group-hover:text-foreground">
        <span className="tabular-nums max-sm:hidden">{plural(month)}</span>
        <span className="tabular-nums sm:hidden">{plural(fortnight)}</span>
        <ArrowUpRight
          aria-hidden="true"
          className="h-3.5 w-3.5 transition-transform duration-200 ease-out motion-safe:group-hover:-translate-y-px motion-safe:group-hover:translate-x-px"
        />
      </div>
    </a>
  );
}
