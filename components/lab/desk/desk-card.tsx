"use client"

import { memo } from "react"
import Link from "next/link"
import { Download } from "lucide-react"
import { cn } from "@/lib/utils"
import CardFace, { type CardItem } from "@/components/work/card-face"
import { cardAction, kindLabel } from "@/components/work/card-action"
import { isIcon } from "./layout"

// What a card tells the desk about, and how the desk gets hold of its
// elements to move them. The desk makes one of these for every card, once,
// so a card only draws itself again when its own props change.
export interface CardEvents {
  setCard: (i: number, el: HTMLDivElement | null) => void
  setShadow: (i: number, el: HTMLDivElement | null) => void
  setButton: (i: number, el: HTMLButtonElement | null) => void
  setTag: (i: number, el: HTMLAnchorElement | null) => void
  hover: (i: number, e: React.PointerEvent) => void
  unhover: () => void
  focus: (i: number, e: React.FocusEvent<HTMLDivElement>) => void
  blur: (i: number, e: React.FocusEvent<HTMLDivElement>) => void
  open: (i: number) => void
  key: (i: number, e: React.KeyboardEvent) => void
}

// One piece of work lying on the desk: the card, its lifted shadow and, for
// an icon pack, its download tag. Memoised: when another card starts playing,
// only the two cards whose playing changed are drawn again, not all seven
// with their images, so it doesn't cost a long frame while cards still move.
// (For the same reason, what changes while someone draws, the tag being out
// of reach in the pile, is set by the engine, not passed in here.)
export const DeskCard = memo(function DeskCard({
  item,
  i,
  z,
  playing,
  on,
}: {
  item: CardItem
  i: number
  // Where it starts in the pile, until the engine takes over
  z: number
  playing: boolean
  on: CardEvents
}) {
  const tag = isIcon(item) ? cardAction(item) : null
  return (
    <div
      ref={(el) => on.setCard(i, el)}
      data-desk-card={i}
      // Positioned and shown by the engine. Its fade in is opacity on its own
      // layer too, so dropping in doesn't repaint the page. Until it drops
      // in, it's out of reach as well as out of sight.
      style={{ zIndex: z }}
      className={cn(
        "pointer-events-none absolute left-0 top-0 cursor-grab opacity-0 will-change-[transform,opacity] active:cursor-grabbing",
        // A finger moving up or down first scrolls the page; the card is
        // picked up by a sideways move or a moment's rest
        "touch-pan-y touch-pinch-zoom [-webkit-touch-callout:none]",
        // Its width is what the tag's label is sized by
        "[container-type:inline-size]",
        // The icon packs are smaller prints
        tag ? "w-[calc(var(--card-w)*var(--icon-k))]" : "w-[var(--card-w)]",
      )}
      onPointerEnter={(e) => on.hover(i, e)}
      onPointerLeave={on.unhover}
      onFocus={(e) => on.focus(i, e)}
      onBlur={(e) => on.blur(i, e)}
    >
      {/* A deeper shadow, faded in when the card is picked up */}
      <div
        ref={(el) => on.setShadow(i, el)}
        aria-hidden="true"
        className="pointer-events-none invisible absolute inset-0 rounded-[5.5%/4.4%] opacity-0 shadow-[0_26px_50px_-16px_rgb(0_0_0/0.42),0_10px_20px_-10px_rgb(0_0_0/0.22)] will-change-[opacity,transform]"
      />
      <button
        ref={(el) => on.setButton(i, el)}
        type="button"
        aria-label={`${item.company}, ${kindLabel(item).toLowerCase()}`}
        onClick={() => on.open(i)}
        onKeyDown={(e) => on.key(i, e)}
        className="relative block w-full rounded-[5.5%/4.4%] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_img]:pointer-events-none"
      >
        <CardFace
          item={item}
          playing={playing}
          sizes="(max-width: 640px) 45vw, 270px"
          className="shadow-[0_0_0_1px_rgb(0_0_0/0.04),0_1px_2px_rgb(0_0_0/0.06),0_6px_16px_-8px_rgb(0_0_0/0.24)]"
        />
      </button>
      {tag && (
        // The download, on a green tag stuck to the bottom of the card. It's a
        // link of its own, so it works without opening anything. Centred on
        // the card's bottom edge, half on and half off it.
        <div className="pointer-events-none absolute inset-x-0 -bottom-3 flex justify-center [@container(min-width:140px)]:-bottom-3.5">
          <Link
            ref={(el) => on.setTag(i, el)}
            href={tag.href}
            target="_blank"
            rel="noopener noreferrer"
            draggable={false}
            aria-label={`Download ${item.company}${item.price ? `, ${item.price.toLowerCase()}` : ""}`}
            className={cn(
              // Near-black on the green, as on every download button: white
              // on it is too faint to read at this size
              "group relative inline-flex h-6 items-center gap-0.5 whitespace-nowrap rounded-full bg-[#34C759] pl-2.5 pr-2 text-[11px] font-semibold text-neutral-950",
              // On a card 140px or more across there's room for the whole label
              "[@container(min-width:140px)]:h-7 [@container(min-width:140px)]:gap-1 [@container(min-width:140px)]:pl-3 [@container(min-width:140px)]:pr-2.5 [@container(min-width:140px)]:text-xs",
              // (Darker only under a mouse: on a touch screen a hover sticks
              // after a tap)
              "shadow-[0_1px_2px_rgb(0_0_0/0.12),0_6px_14px_-6px_rgb(0_0_0/0.4)] transition-colors [transform:scale(1)] [@media(hover:hover)]:hover:bg-[#2DB04F]",
              // A bigger target than it looks, for fingers
              "before:absolute before:-inset-x-1 before:-inset-y-2.5 before:content-['']",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
              // Taking presses is up to the engine: not until its card has
              // dropped in, nor while it's piled up
              "pointer-events-none",
            )}
          >
            {/* On a small card the tag says what matters, that it's free and
                that it downloads, the download said by the arrow into a tray
                (the site's dock has it for downloads too, where a plain arrow
                down could be read as "scroll down"); on a bigger one, the
                lot */}
            <span className="[@container(min-width:140px)]:hidden">{item.price ?? "Download"}</span>
            <span className="hidden [@container(min-width:140px)]:inline">{tag.label}</span>
            <Download
              aria-hidden="true"
              className="h-3 w-3 transition-transform motion-safe:[@media(hover:hover)]:group-hover:translate-y-0.5 [@container(min-width:140px)]:h-3.5 [@container(min-width:140px)]:w-3.5"
            />
          </Link>
        </div>
      )}
    </div>
  )
})
