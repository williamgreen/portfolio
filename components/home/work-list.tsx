"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import WorkArt, { type ArtItem } from "@/components/work/work-art";
import { Row, Tile } from "@/components/site/row";
import { WORK_GLYPHS } from "@/components/site/glyphs";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";
import { cn } from "@/lib/utils";

// Where a piece of work leads: a case study to its page here, an app to its
// own site
const workHref = (item: ArtItem) =>
  item.kind === "case-study" || !item.externalLink
    ? `/work/${item.slug}`
    : item.externalLink;

// With a pointer and room beside the column, the work shows in a card that
// glides alongside the list, level with the pointer
const FLOAT_QUERY = "(hover: hover) and (min-width: 1024px)";
// Without, it shows in a card above the list, a piece at a time
const TURN_MS = 4500;

function useMedia(query: string) {
  const [match, setMatch] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const update = () => setMatch(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, [query]);
  return match;
}

// Every piece stacked, the one showing on top; only that one plays
function Stack({
  items,
  active,
  playing,
}: {
  items: ArtItem[];
  active: number;
  playing: boolean;
}) {
  return (
    <div className="relative [container-type:inline-size]">
      <div className="aspect-[4/3]" />
      {items.map((it, i) => (
        <div
          key={it.slug}
          className={cn(
            "absolute inset-0 transition-opacity ease-out",
            i === active
              ? "opacity-100 duration-300"
              : "opacity-0 duration-200",
          )}
        >
          <WorkArt item={it} playing={playing && i === active} width={600} />
        </div>
      ))}
    </div>
  );
}

export default function WorkList({ items }: { items: ArtItem[] }) {
  const reduced = usePrefersReducedMotion();
  const float = useMedia(FLOAT_QUERY);
  const listRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [last, setLast] = useState(0);

  // The floating card follows the pointer's height, eased, written straight
  // to the element so moving the pointer draws nothing else
  const target = useRef(0);
  const pos = useRef({ y: 0, set: false });
  const frame = useRef(0);

  const place = () => {
    frame.current = 0;
    const card = cardRef.current;
    const list = listRef.current;
    if (!card || !list) return;
    const r = list.getBoundingClientRect();
    const w = Math.max(0, Math.min(300, r.left - 64));
    const h = (w * 3) / 4;
    const y = Math.min(
      Math.max(target.current - h / 2, 16),
      window.innerHeight - h - 16,
    );
    if (!pos.current.set || reduced) pos.current = { y, set: true };
    else pos.current.y += (y - pos.current.y) * 0.2;
    card.style.width = `${w}px`;
    card.style.transform = `translate3d(${(r.right + 40).toFixed(0)}px, ${pos.current.y.toFixed(2)}px, 0)`;
    if (Math.abs(y - pos.current.y) > 0.3)
      frame.current = requestAnimationFrame(place);
  };

  const follow = (clientY: number) => {
    target.current = clientY;
    if (!frame.current) frame.current = requestAnimationFrame(place);
  };

  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  useEffect(() => {
    // Comes in where the pointer is next time, rather than gliding from
    // where it left
    if (hovered === null) pos.current.set = false;
  }, [hovered]);

  return (
    <div ref={listRef} onPointerLeave={() => setHovered(null)}>
      {!float && <InlinePreview items={items} reduced={reduced} />}

      {items.map((item, i) => {
        const Glyph = WORK_GLYPHS[item.slug];
        return (
          <Row
            key={item.slug}
            href={workHref(item)}
            title={item.title}
            detail={item.subtitle.replace(/\.$/, "")}
            tile={
              <Tile>
                {Glyph ? (
                  <Glyph />
                ) : (
                  <span className="text-[13px] font-medium">
                    {item.title[0]}
                  </span>
                )}
              </Tile>
            }
            trailing={
              <span className="shrink-0 text-[13px] tabular-nums text-neutral-400">
                {item.year}
              </span>
            }
            onPointerEnter={(e) => {
              if (e.pointerType !== "mouse") return;
              follow(e.clientY);
              setHovered(i);
              setLast(i);
            }}
            onPointerMove={(e) =>
              e.pointerType === "mouse" && follow(e.clientY)
            }
          />
        );
      })}

      {float &&
        createPortal(
          // On the page itself: inside the list, a section's entrance
          // animation would make it the box "fixed" is measured from
          <div
            ref={cardRef}
            aria-hidden="true"
            className="pointer-events-none fixed left-0 top-0 z-20 w-[300px]"
          >
            <div
              className={cn(
                "origin-left rounded-[16px] shadow-[0_1px_2px_rgb(0_0_0/0.05),0_16px_36px_-14px_rgb(0_0_0/0.22)] transition-[opacity,transform] ease-out",
                hovered !== null
                  ? "scale-100 opacity-100 duration-300"
                  : "scale-[0.96] opacity-0 duration-200",
              )}
            >
              <Stack
                items={items}
                active={hovered ?? last}
                playing={!reduced && hovered !== null}
              />
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

// On phones and tablets: the work above the list, a piece at a time, and
// only while it's on screen
function InlinePreview({
  items,
  reduced,
}: {
  items: ArtItem[];
  reduced: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => setOnScreen(e.isIntersecting),
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!onScreen || reduced || items.length < 2) return;
    const t = window.setTimeout(
      () => setActive((k) => (k + 1) % items.length),
      TURN_MS,
    );
    return () => window.clearTimeout(t);
  }, [active, onScreen, reduced, items.length]);

  return (
    <div ref={ref} className="mb-2 px-1.5 pt-1">
      <Stack items={items} active={active} playing={onScreen && !reduced} />
      <div className="mt-2 flex items-center justify-between gap-3 text-[13px]">
        <p
          className="min-w-0 truncate font-medium text-foreground"
          aria-live="polite"
        >
          {items[active]?.title}
        </p>
        <div className="-mr-1.5 flex shrink-0">
          {items.map((it, i) => (
            <button
              key={it.slug}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Show ${it.title}`}
              aria-current={i === active}
              className="p-1.5"
            >
              <span
                className={cn(
                  "block h-1.5 rounded-full transition-all duration-300",
                  i === active
                    ? "w-4 bg-foreground"
                    : "w-1.5 bg-neutral-300 dark:bg-neutral-700",
                )}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
