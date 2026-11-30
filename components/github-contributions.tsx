"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Github } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ContributionDay } from "@/lib/github";

const LEVEL_CLASSES: Record<ContributionDay["level"], string> = {
  0: "bg-neutral-200 dark:bg-neutral-800",
  1: "bg-green-300 dark:bg-green-900",
  2: "bg-green-400 dark:bg-green-700",
  3: "bg-green-500 dark:bg-green-600",
  4: "bg-green-700 dark:bg-green-500",
};

const BAR_WIDTH = 7;
const BAR_GAP = 3;
const STAGGER_MS = 25;

function formatDay(date: string) {
  // Dates are calendar days, so read and print them in UTC to avoid shifting
  // a day in the visitor's own time zone.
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

interface GithubContributionsProps {
  days: ContributionDay[];
  username: string;
  className?: string;
}

export default function GithubContributions({ days, username, className }: GithubContributionsProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const [animate, setAnimate] = useState(true);
  const [tooltipLeft, setTooltipLeft] = useState(0);
  const cardRef = useRef<HTMLAnchorElement>(null);
  const barsRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  const total = days.reduce((sum, day) => sum + day.count, 0);

  // Grow the bars in, one after another, once the page has mounted
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setAnimate(!reduce);
    const timer = setTimeout(() => setShown(true), reduce ? 0 : 250);
    return () => clearTimeout(timer);
  }, []);

  // Centre the tooltip over the hovered bar, kept inside the card's edges
  useLayoutEffect(() => {
    if (hovered === null || !cardRef.current || !barsRef.current || !tooltipRef.current) return;
    const cardWidth = cardRef.current.offsetWidth;
    const barsLeft = barsRef.current.offsetLeft;
    const tipWidth = tooltipRef.current.offsetWidth;
    const centre = barsLeft + hovered * (BAR_WIDTH + BAR_GAP) + BAR_WIDTH / 2;
    setTooltipLeft(Math.min(Math.max(centre - tipWidth / 2, 0), cardWidth - tipWidth));
  }, [hovered]);

  // Keep showing the last day while the tooltip fades out, and only slide the
  // tooltip between bars once it's already open
  const lastHovered = useRef<number | null>(null);
  const wasOpen = lastHovered.current !== null && hovered !== null;
  if (hovered !== null) lastHovered.current = hovered;
  const shownDay = lastHovered.current === null ? null : days[lastHovered.current];
  const open = hovered !== null;

  return (
    <a
      ref={cardRef}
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
        "transition-colors duration-200 hover:bg-muted/70",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        className,
      )}
    >
      {/* Same line box as the name (16px on 24px): the bars stand on its
          baseline and are as tall as Inter's capitals, so they line up with
          the top and bottom of "Will Green" */}
      <div
        className="flex h-6 items-baseline text-base font-semibold leading-6"
        onMouseMove={(e) => {
          // Work out the day from the pointer's position across the whole
          // row, so the gaps between bars and the space above them count too
          if (!barsRef.current) return;
          const x = e.clientX - barsRef.current.getBoundingClientRect().left;
          const i = Math.floor((x + BAR_GAP / 2) / (BAR_WIDTH + BAR_GAP));
          setHovered(Math.min(Math.max(i, 0), days.length - 1));
        }}
      >
        <span aria-hidden="true">&#8203;</span>
        <div
          ref={barsRef}
          aria-hidden="true"
          className="ml-auto flex items-baseline opacity-60 saturate-50 transition-[opacity,filter] duration-300 group-hover:opacity-100 group-hover:saturate-100 group-focus-visible:opacity-100 group-focus-visible:saturate-100"
          style={{ gap: BAR_GAP }}
        >
          {days.map((day, i) => {
            const distance = hovered === null ? Infinity : Math.abs(i - hovered);
            const scale = !shown ? 0 : distance === 0 ? 0.6 : distance === 1 ? 0.8 : 1;
            return (
              <div
                key={day.date}
                className={cn("h-[0.727em] rounded-[2px]", LEVEL_CLASSES[day.level])}
                style={{
                  width: BAR_WIDTH,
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

      {/* Same line box as "Designer" (14px on 20px), so the smaller caption
          shares its baseline */}
      <div className="flex h-5 items-baseline text-sm leading-5">
        <span aria-hidden="true">&#8203;</span>
        <span className="flex items-baseline gap-1 text-xs text-muted-foreground/80">
          <Github className="h-3 w-3 shrink-0 self-center" aria-hidden="true" />
          {plural(total)}
        </span>
        <span className="ml-auto pl-2 text-xs text-muted-foreground/60">{days.length}d</span>
      </div>

      {/* Hover tooltip. It opens below the widget: the widget sits at the very
          top of the page, so there isn't reliably room above it */}
      <div
        ref={tooltipRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-full z-50 mt-1.5 whitespace-nowrap rounded-md bg-neutral-900 px-2 py-1.5 text-[11px] leading-tight text-white shadow-lg dark:bg-neutral-100 dark:text-neutral-900"
        style={{
          left: tooltipLeft,
          opacity: open ? 1 : 0,
          transform: open ? "translateY(0)" : "translateY(-3px)",
          transition: `opacity 120ms ease, transform 120ms ease${wasOpen ? ", left 120ms ease" : ""}`,
        }}
      >
        {shownDay && (
          <>
            <p className="font-medium">{formatDay(shownDay.date)}</p>
            <p className="text-neutral-400 dark:text-neutral-500">
              {shownDay.count === 0 ? "No contributions" : plural(shownDay.count)}
            </p>
          </>
        )}
      </div>
    </a>
  );
}
