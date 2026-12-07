"use client"

import Image from "next/image"
import { cn } from "@/lib/utils"
import CardFace, { CARD_BG, type CardItem } from "@/components/work/card-face"

interface StageCardProps {
  item: CardItem
  playing: boolean
  sizes: string
  priority?: boolean
  className?: string
}

// A card as the stage shows it: the shared CardFace for everything but the
// icon packs. CardFace prints a pack's name under its icon, and on the stage
// that name sits right above a caption that says it again; the cards are meant
// to be the work alone, with no titles. So the stage draws the packs itself:
// the icon in the middle of the card and the Free sticker, nothing else. (The
// icon and sticker are CardFace's, copied, with its icon-bob and sticker-pop
// keyframes from globals.css.)
export default function StageCardFace({ item, playing, sizes, priority, className }: StageCardProps) {
  const art = item.card
  if (art?.layout !== "icon") {
    return <CardFace item={item} playing={playing} sizes={sizes} priority={priority} className={className} />
  }
  return (
    <div
      className={cn(
        "relative aspect-[4/5] w-full select-none rounded-[5.5%/4.4%] [container-type:inline-size]",
        className,
      )}
      style={{ backgroundColor: CARD_BG }}
    >
      {/* A touch above the middle: the icon's shadow falls below it */}
      <div className="absolute left-[28cqw] top-[38cqw] w-[44cqw]">
        <div className={cn("relative aspect-square", playing && "motion-safe:animate-[icon-bob_3.2s_ease-in-out_infinite]")}>
          <div className="absolute inset-[2%] rounded-[24%] shadow-[0_22px_40px_-16px_rgb(0_0_0/0.45)]" />
          <Image
            src={art.image}
            alt=""
            fill
            sizes={sizes}
            priority={priority}
            draggable={false}
            className="ios-app-icon object-cover"
          />
        </div>
      </div>
      {item.price && <PriceSticker price={item.price} playing={playing} />}
    </div>
  )
}

// A round sticker in the top corner, like a price tag on something in a shop.
// Near-black on the green: white on it is too faint to read easily.
function PriceSticker({ price, playing }: { price: string; playing: boolean }) {
  return (
    <div className="absolute right-[6cqw] top-[6cqw] rotate-[12deg]">
      <div
        className={cn(
          "flex aspect-square w-[19cqw] items-center justify-center rounded-full bg-[#34C759] text-[4.6cqw] font-semibold text-neutral-950 shadow-[0_6px_14px_-6px_rgb(0_0_0/0.4)]",
          playing && "motion-safe:animate-[sticker-pop_600ms_cubic-bezier(0.34,1.56,0.64,1)]",
        )}
      >
        {price}
      </div>
    </div>
  )
}
