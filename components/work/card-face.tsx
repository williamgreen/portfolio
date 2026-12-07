"use client"

import { memo, useEffect, useState } from "react"
import Image from "next/image"
import { cn } from "@/lib/utils"
import type { WorkItem } from "@/lib/work"

export type CardItem = Omit<WorkItem, "body">

// Every card's background, whatever is on it. Keep in step with BG in
// scripts/make-work-art.py, which bakes it into the full-card art.
export const CARD_BG = "#F5F5F5"

// A phone screen's top corners, as a share of the card's width (the screen
// is 72% of the card wide; its own radius is 13.9% of its width)
const PHONE = "absolute inset-x-[14cqw] top-[12.5cqw] bottom-0 rounded-t-[10cqw]"
const SCREEN_MS = 3000

// Keeps something mounted for a moment after it's switched off, so it can
// fade out rather than vanish
function useLinger(on: boolean, ms: number) {
  const [shown, setShown] = useState(on)
  useEffect(() => {
    if (on) {
      setShown(true)
      return
    }
    const t = window.setTimeout(() => setShown(false), ms)
    return () => window.clearTimeout(t)
  }, [on, ms])
  return shown
}

// Muted, looping and only there while the card plays, so one video decodes at
// a time. It fades in over the still once frames are actually coming, and it
// starts from the moment the still was taken (startAt, in seconds), so the
// card doesn't jump back to the video's first frame as it comes to life.
function CardVideo({
  sources,
  startAt,
  playing,
  className,
}: {
  sources: string[]
  startAt?: number
  playing: boolean
  className?: string
}) {
  const mounted = useLinger(playing, 300)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!mounted) setReady(false)
  }, [mounted])
  if (!mounted) return null
  return (
    <video
      muted
      loop
      autoPlay
      playsInline
      preload="auto"
      aria-hidden="true"
      onPlaying={() => setReady(true)}
      className={cn(
        "absolute inset-0 h-full w-full object-cover transition-opacity duration-300",
        playing && ready ? "opacity-100" : "opacity-0",
        className,
      )}
    >
      {sources.map((src) => (
        <source
          key={src}
          src={startAt ? `${src}#t=${startAt}` : src}
          type={src.endsWith(".webm") ? "video/webm" : "video/mp4"}
        />
      ))}
    </video>
  )
}

// The extra screens take turns over the first one, cross-fading
function useScreenTurn(count: number, playing: boolean) {
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    if (!playing || count < 2) {
      setTurn(0)
      return
    }
    const t = window.setInterval(() => setTurn((n) => (n + 1) % count), SCREEN_MS)
    return () => window.clearInterval(t)
  }, [playing, count])
  return turn
}

interface CardFaceProps {
  item: CardItem
  // While true the card's content runs: its video plays, its screens take
  // turns, its icon bobs. Only the card in front should be playing.
  playing: boolean
  sizes: string
  priority?: boolean
  className?: string
}

// A work card: 4:5, the same plain background for everything, and nothing on
// it but the work. The card's corners are rounded with a radius that works
// out the same on both axes (5.5% of the width).
function CardFace({ item, playing, sizes, priority, className }: CardFaceProps) {
  const art = item.card
  const screens = art ? [art.image, ...(art.screens ?? [])] : []
  const turn = useScreenTurn(screens.length, playing)
  if (!art) return null

  return (
    <div
      className={cn(
        "relative aspect-[4/5] w-full select-none rounded-[5.5%/4.4%] [container-type:inline-size]",
        className,
      )}
      style={{ backgroundColor: CARD_BG }}
    >
      {art.layout === "full" && (
        <>
          <Image
            src={art.image}
            alt=""
            fill
            sizes={sizes}
            priority={priority}
            draggable={false}
            className="rounded-[inherit] object-cover"
          />
          {art.video && (
            <CardVideo sources={art.video} startAt={art.stillAt} playing={playing} className="rounded-[inherit]" />
          )}
        </>
      )}

      {art.layout === "phone" && (
        // A bare screen, no device, running off the bottom of the card
        <div className={cn(PHONE, "shadow-[0_0_0_1px_rgb(0_0_0/0.05),0_18px_40px_-18px_rgb(0_0_0/0.35)]")}>
          {screens.map((src, i) => (
            <Image
              key={src}
              src={src}
              alt=""
              fill
              sizes={sizes}
              priority={priority && i === 0}
              draggable={false}
              className={cn(
                "rounded-t-[10cqw] object-cover object-top",
                i > 0 && "transition-opacity duration-500",
                i > 0 && (turn >= i ? "opacity-100" : "opacity-0"),
              )}
            />
          ))}
          {art.video && (
            <CardVideo
              sources={art.video}
              startAt={art.stillAt}
              playing={playing}
              className="rounded-t-[10cqw] object-top"
            />
          )}
        </div>
      )}

      {art.layout === "icon" && (
        <>
          {/* The icon and its name, as a group, sit in the middle of the card */}
          <div className="absolute left-[28cqw] top-[30cqw] w-[44cqw]">
            <div className={cn("relative aspect-square", playing && "motion-safe:animate-[icon-bob_3.2s_ease-in-out_infinite]")}>
              <div className="absolute inset-[2%] rounded-[24%] shadow-[0_22px_40px_-16px_rgb(0_0_0/0.45)]" />
              <Image
                src={art.image}
                alt=""
                fill
                sizes="(max-width: 640px) 30vw, 160px"
                priority={priority}
                draggable={false}
                className="ios-app-icon object-cover"
              />
            </div>
          </div>
          <p className="absolute inset-x-0 top-[84cqw] text-center text-[4.6cqw] font-medium tracking-tight text-neutral-500">
            {item.title}
          </p>
          {item.price && <PriceSticker price={item.price} playing={playing} />}
        </>
      )}
    </div>
  )
}

// Memoised: a deck re-renders whenever its front card changes or a piece is
// opened, and only the faces whose props changed (the one that starts or
// stops playing) need to render again
export default memo(CardFace)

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
