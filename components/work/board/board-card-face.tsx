"use client"

import { memo, useEffect, useRef, useState } from "react"
import Image from "next/image"
import { useTheme } from "next-themes"
import { cn } from "@/lib/utils"
import type { WorkItem } from "@/lib/work"

export type BoardItem = Omit<WorkItem, "body">

// Every card's grey: a light one, the same as the lab's cards (CARD_BG in
// ../card-face), and in the dark a dark one, a step up from the board. Art
// made at 4:3 has it baked in, in both (BG and BG_DARK in
// scripts/make-work-art.py).
const FACE = "bg-[#F5F5F5] dark:bg-[#1A1A1A]"

// A card's corners, as a share of its width, so they scale with it (12px on
// the desktop board). Its shadows, which live on elements of their own
// beside it, are rounded the same.
export const CARD_RADIUS = "rounded-[5.2cqw]"

// How the work sits on a card, in shares of the card's width (cqw), so it
// looks the same at every size. Like the reference's index: bare screens on the grey,
// centred, with plenty of grey round them.
//
// Macro: one phone screen, hung from near the top and running off the
// bottom. Its corners are the phone's (13.9% of the screen's width).
const PHONE = { width: 41, top: 8.5 }
// Scene: three screens side by side, each the shape of Scene's screenshots
// (1000 x 2169). Three phone screens tall enough to run off the bottom of a
// 4:3 card would fill it edge to edge, so they stand whole in the middle
// instead, with the same grey above, below and either side of them.
const SCREENS = { width: 24, gap: 2.5 }
const SCREEN_RATIO = 2169 / 1000
// While Scene's card plays, its screens lift one after another, each for
// this long
const SCREEN_TURN_MS = 1500

// A bare screen's edge: a hairline and a soft, low shadow, as the panels in
// the board art have. In the dark the hairline is light, so a dark screen's
// edge shows against the dark card.
const SCREEN_EDGE = cn(
  "shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.06),0_6px_14px_-6px_rgb(0_0_0/0.18)]",
  "dark:shadow-[0_0_0_1px_rgb(255_255_255/0.08),0_1px_2px_rgb(0_0_0/0.3),0_6px_14px_-6px_rgb(0_0_0/0.5)]",
)

// A video that has stopped fades back out to the still this fast, once it's
// showing the still's picture again (see BoardVideo). The open card's, which
// starts to fade on its way back down, has finished this long after the
// card is down (see BoardOpen).
export const HAND_BACK_MS = 150
// If going back to the still's picture takes longer than this, it fades out
// anyway
const HAND_BACK_WAIT_MS = 600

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

// Muted, looping and only there while the card plays. It fades in over the
// still once frames are actually coming, and starts from the moment the
// still was taken (startAt, in seconds), so the card doesn't jump to another
// picture as it comes to life.
//
// Stopped, it's paused and taken back to that moment, and only fades out
// once that's the picture it shows: fading out from wherever it had got to
// would show two pictures through each other for a moment. Then it goes, so
// only the card that's playing is decoding video. But a video with a rest
// (the stretch of it that shows the still's picture: Macro's, whose count
// runs up to the still's number) that's stopped outside it fades out from
// where it is: going back would change the picture at once, the number and
// all, which shows more than a moment's fade from one to the other.
//
// Unless it's told to hold (holdOnStop), as the open card's is: that one
// stops at any moment, as the card starts back down, and going back to the
// still's moment first would change the whole picture at once on the
// biggest thing on the screen. So it pauses where it is and stays just as
// it is, showing that frame, until the open view fades it out, on the last,
// slow part of the way down, the card all but back and small, and goes.
// (Faded on the fast part of the way down, it had the browser blend a big
// video into those frames; taken off the page on the way, it has it lay out
// and paint the card again.)
function BoardVideo({
  sources,
  startAt = 0,
  rest,
  playing,
  holdOnStop = false,
  onPlaying,
  className,
}: {
  sources: string[]
  startAt?: number
  rest?: [number, number]
  playing: boolean
  holdOnStop?: boolean
  onPlaying?: () => void
  className?: string
}) {
  // There while it plays, and until it has handed back to the still
  const [mounted, setMounted] = useState(playing)
  // Showing over the still
  const [shown, setShown] = useState(false)
  const shownRef = useRef(false)
  const ref = useRef<HTMLVideoElement>(null)
  // Set going and not playing yet. Only the first 'playing' after that says
  // it has started: a looping video fires another each time it comes back
  // round, and one after any stall, and passed on, those would time the
  // board's turn again from there.
  const starting = useRef(false)
  // All of it, without a rest of its own
  const [restFrom, restTo] = rest ?? [0, Infinity]

  const show = (on: boolean) => {
    shownRef.current = on
    setShown(on)
  }

  useEffect(() => {
    if (playing) setMounted(true)
  }, [playing])

  useEffect(() => {
    const video = ref.current
    if (!video) return
    if (playing) {
      video.play().catch(() => {})
      return
    }
    video.pause()
    // Never seen: it simply goes
    if (!shownRef.current) {
      setMounted(false)
      return
    }
    // Held: it stays as it is, paused (see above)
    if (holdOnStop) return
    let done = false
    let gone = 0
    const handBack = () => {
      if (done) return
      done = true
      show(false)
      gone = window.setTimeout(() => setMounted(false), HAND_BACK_MS)
    }
    // Once the still's picture is the one on screen: a frame after it has
    // got there. (Not when the video next hands over a frame: a paused one
    // may not, after a seek.)
    let frame = 0
    const onSeeked = () => {
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(handBack)
      })
    }
    const at = video.currentTime
    if (at < restFrom || at >= restTo) handBack()
    else {
      video.addEventListener("seeked", onSeeked, { once: true })
      video.currentTime = startAt
    }
    const giveUp = window.setTimeout(handBack, HAND_BACK_WAIT_MS)
    return () => {
      done = true
      video.removeEventListener("seeked", onSeeked)
      cancelAnimationFrame(frame)
      window.clearTimeout(gone)
      window.clearTimeout(giveUp)
    }
  }, [playing, mounted, startAt, restFrom, restTo, holdOnStop])

  if (!mounted) return null
  return (
    <video
      // A new element for new sources (the theme changed): a video doesn't
      // load new sources of its own accord
      key={sources.join()}
      ref={ref}
      muted
      loop
      autoPlay
      playsInline
      preload="auto"
      aria-hidden="true"
      // Each time it's set going from paused (by autoPlay or play()), and
      // only then, 'play' comes before its first 'playing'
      onPlay={() => {
        starting.current = true
      }}
      onPlaying={() => {
        show(true)
        if (!starting.current) return
        starting.current = false
        onPlaying?.()
      }}
      className={cn(
        "absolute inset-0 h-full w-full object-cover transition-opacity",
        shown ? "opacity-100 duration-300" : "opacity-0 duration-150",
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

interface BoardCardFaceProps {
  item: BoardItem
  // While true the card's content runs: its video plays, or its screens
  // lift one after another. Only one card should be playing at a time. Off,
  // it shows its still.
  playing: boolean
  // Stopped, its video holds the frame it had got to, for whatever's showing
  // the card to fade out (see BoardVideo), as the open card's does
  holdOnStop?: boolean
  // When its video starts playing (each time it's set going)
  onPlaying?: () => void
  // About how wide the card is drawn, in CSS px, for picking image sizes
  width: number
  priority?: boolean
  className?: string
}

// A card on the board: 4:3, the same grey and treatment for every piece of
// work, and nothing on it but the work. Its corners are 5.2% of its width, so
// they scale with it. Sits in a container the card's width (the card's
// wrapper), which the sizes here are shares of. To a screen reader it's one
// picture, named for the work.
//
// The face has no shadow of its own: an outset shadow on something whose
// content changes (a video playing) has the browser repaint the whole card
// every frame, so the shadows are on elements of their own beside it.
function BoardCardFace({ item, playing, holdOnStop, onPlaying, width, priority, className }: BoardCardFaceProps) {
  const { resolvedTheme } = useTheme()
  const art = item.board
  if (!art) return null
  const px = (share: number) => `${Math.ceil((width * share) / 100)}px`
  // Art made for each theme: the video's chosen as it starts playing, by
  // which theme is showing, and the stills swapped by CSS (each loads only
  // when it's shown, so it's never both)
  const dark = art.dark
  const video = (resolvedTheme === "dark" && dark?.video) || art.video

  return (
    <div
      role="img"
      aria-label={[item.title, item.subtitle].filter(Boolean).join(". ")}
      className={cn("relative aspect-[4/3] w-full select-none overflow-hidden", FACE, CARD_RADIUS, className)}
    >
      {art.layout === "full" && (
        // Made at 4:3 with the grey in it, so it fills the card exactly
        <>
          <Image
            src={art.image}
            alt=""
            fill
            sizes={px(100)}
            priority={priority && !dark}
            draggable={false}
            className={cn("object-cover", dark && "dark:hidden")}
          />
          {dark && (
            <Image
              src={dark.image}
              alt=""
              fill
              sizes={px(100)}
              draggable={false}
              className="hidden object-cover dark:block"
            />
          )}
          {video && (
            <BoardVideo
              sources={video}
              startAt={art.stillAt}
              rest={art.rest}
              playing={playing}
              holdOnStop={holdOnStop}
              onPlaying={onPlaying}
            />
          )}
        </>
      )}

      {art.layout === "phone" && (
        <div
          className={cn("absolute bottom-0 overflow-hidden rounded-t-[5.7cqw]", SCREEN_EDGE)}
          style={{ left: `${(100 - PHONE.width) / 2}cqw`, width: `${PHONE.width}cqw`, top: `${PHONE.top}cqw` }}
        >
          <Image
            src={art.image}
            alt=""
            fill
            sizes={px(PHONE.width)}
            priority={priority}
            draggable={false}
            className="object-cover object-top"
          />
          {video && (
            <BoardVideo
              sources={video}
              startAt={art.stillAt}
              rest={art.rest}
              playing={playing}
              holdOnStop={holdOnStop}
              onPlaying={onPlaying}
              className="object-top"
            />
          )}
        </div>
      )}

      {art.layout === "screens" && (
        <ScreenRow
          screens={[art.image, ...(art.screens ?? [])]}
          sizes={px(SCREENS.width)}
          priority={priority}
          playing={playing}
        />
      )}
    </div>
  )
}

// Which of n screens is lifted, taking turns while playing (null while not).
// The first lifts a moment after the card starts playing, so it doesn't land
// in the same frame as whatever set it playing; that moment also means a
// card that plays for n turns' time stops before the first lifts again.
function useLiftTurn(n: number, playing: boolean) {
  const [turn, setTurn] = useState<number | null>(null)
  useEffect(() => {
    if (!playing || n < 2) {
      setTurn(null)
      return
    }
    let k = 0
    let t = window.setTimeout(function next() {
      setTurn(k++ % n)
      t = window.setTimeout(next, SCREEN_TURN_MS)
    }, 120)
    return () => window.clearTimeout(t)
  }, [n, playing])
  return turn
}

// Screens side by side, in the middle of the card, the same grey all round.
// While the card plays they lift a little, one after another, and settle
// back: a transition on each screen's transform, which the browser runs on
// its own. Each screen is given a layer of its own only while the card
// plays, so lifting one doesn't repaint the card round it.
function ScreenRow({
  screens,
  sizes,
  priority,
  playing,
}: {
  screens: string[]
  sizes: string
  priority?: boolean
  playing: boolean
}) {
  const n = screens.length
  const rowWidth = n * SCREENS.width + (n - 1) * SCREENS.gap
  const height = SCREENS.width * SCREEN_RATIO
  const lifted = useLiftTurn(n, playing)
  // (Kept for a moment after it stops, so the last one settles back down on
  // its layer rather than being drawn back into the card mid-way)
  const layered = useLinger(playing, 700)
  return (
    <div
      className="absolute flex"
      style={{
        left: `${(100 - rowWidth) / 2}cqw`,
        top: `${(75 - height) / 2}cqw`,
        gap: `${SCREENS.gap}cqw`,
      }}
    >
      {screens.map((src, i) => (
        <div
          key={src}
          className={cn(
            "relative overflow-hidden rounded-[3.3cqw] bg-black transition-transform duration-500 [transition-timing-function:cubic-bezier(0.33,1,0.68,1)]",
            SCREEN_EDGE,
            layered && "will-change-transform",
          )}
          style={{
            width: `${SCREENS.width}cqw`,
            height: `${height}cqw`,
            transform: lifted === i ? "translateY(-4.5%)" : "translateY(0)",
          }}
        >
          <Image src={src} alt="" fill sizes={sizes} priority={priority} draggable={false} className="object-cover" />
        </div>
      ))}
    </div>
  )
}

// Memoised: when one card starts or stops playing, only that card's face
// needs to draw again
export default memo(BoardCardFace)
