"use client"

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useTheme } from "next-themes"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"
import { CardActionLink, kindLabel } from "../card-action"
import BoardCardFace, { CARD_RADIUS, HAND_BACK_MS, type BoardItem } from "./board-card-face"

// Where a card lies on the board, on screen: its middle (px from the
// window's top left corner), its turn (degrees) and how wide it's drawn (px)
export interface CardPlace {
  x: number
  y: number
  r: number
  w: number
}

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)"
// Closed while it's still on its way up, it slows, turns back and speeds up
// again on the way down, rather than setting off back at full speed
const TURN_BACK = "cubic-bezier(0.4, 0, 0.2, 1)"
// How long the card takes to come up off the board, and to go back down
const OPEN_MS = 440
const CLOSE_MS = 380
// Going back down, a video it was showing starts to fade out over its still
// this far into the way down (a share of it): the card has come all but the
// whole way by then (see EASE), and is all but its size on the board
const VIDEO_OUT_AT = 0.55
// With reduced motion it fades in and out where it's shown instead
const FADE_MS = 160
// Once it's up, the words under it fade in, for this long. Then the page
// behind is locked, and then the card plays.
const WORDS_MS = 300
// The open card's own transform: none, but written out as the same three
// steps as the board's, so the browser turns and scales it step by step on
// the way rather than working out a path between two matrices
const UPRIGHT = "translate(0px, 0px) rotate(0deg) scale(1)"
// A tap on the page behind this soon after opening is the second tap of a
// double tap on the card, not a request to close it again. (The second click
// of a double click says so itself.)
const DOUBLE_TAP_MS = 300

// Where the card and its words go. Mostly the card is upright in the middle
// with its words under it: 720px wide on a big screen, nearly the full width
// of a phone, and never so tall that the words fall off the bottom of a short
// window (12rem is kept for them and the room round it all). On a phone on its
// side, short and wide, the words go beside it instead (15rem of them, 1.5rem
// from it), and it's as tall as the screen allows, with room kept for them and
// either side (6rem).
//
// The variant for a phone on its side is [@media(max-height:480px)_and_(min-width:540px)],
// written out in full each time so Tailwind finds it.
const CARD_WIDTH = cn(
  "w-[min(94vw,calc((100svh_-_12rem)*4/3))] sm:w-[min(720px,92vw,calc((100svh_-_12rem)*4/3))]",
  "[@media(max-height:480px)_and_(min-width:540px)]:w-[min(calc((100svh_-_3rem)*4/3),calc(100vw_-_22.5rem))]",
)
const WORDS_WIDTH = cn(
  "w-[min(94vw,calc((100svh_-_12rem)*4/3))] sm:w-[min(720px,92vw,calc((100svh_-_12rem)*4/3))]",
  "[@media(max-height:480px)_and_(min-width:540px)]:w-60",
)

// Lifted up off the board: the hairline it has there, and a shadow further
// below it and softer. On an element of its own, so it's drawn once.
const SHADOW = cn(
  "shadow-[0_0_0_1px_rgb(0_0_0/0.05),0_2px_4px_rgb(0_0_0/0.04),0_32px_64px_-28px_rgb(0_0_0/0.32)]",
  "dark:shadow-[0_0_0_1px_rgb(255_255_255/0.1),0_2px_4px_rgb(0_0_0/0.4),0_32px_64px_-24px_rgb(0_0_0/0.8)]",
)

// Takes the page behind the open card out of reach: inert, for Tab and for
// screen readers, and no longer scrolling. Returns how to put it back. (The
// same as the lab's sheet does: see lockPage in ../work-viewer.)
function lockPage(dialog: HTMLElement) {
  const html = document.documentElement
  const body = document.body
  // Where the scrollbar takes up room (as it does on Windows), its gutter is
  // kept as the page stops scrolling, so nothing behind shifts sideways.
  // Measured before anything changes: measured after, it would make the
  // browser restyle the whole page there and then.
  const bar = window.innerWidth - html.clientWidth
  const keepGutter = bar > 0
  // A browser that can't keep the gutter (Safari before 18.2) has the room
  // kept by hand instead: the page is padded where the bar was, the open
  // view stops short of it, and what's fixed to the window and centred in it
  // (the navigation) is told how much room that is (--page-gutter), so
  // neither the page, the card nor the navigation moves.
  const byHand = keepGutter && !CSS.supports("scrollbar-gutter", "stable")
  const padding = byHand ? parseFloat(getComputedStyle(body).paddingRight) || 0 : 0
  const behind = Array.from(body.children).filter(
    (el): el is HTMLElement => el instanceof HTMLElement && !el.contains(dialog) && !el.inert,
  )
  behind.forEach((el) => (el.inert = true))
  const prevGutter = html.style.getPropertyValue("scrollbar-gutter")
  const prevOverflow = body.style.overflow
  const prevPadding = body.style.paddingRight
  const prevRight = dialog.style.right
  if (byHand) {
    body.style.paddingRight = `${padding + bar}px`
    dialog.style.right = `${bar}px`
    html.style.setProperty("--page-gutter", `${bar}px`)
  } else if (keepGutter) html.style.setProperty("scrollbar-gutter", "stable")
  body.style.overflow = "hidden"
  return () => {
    behind.forEach((el) => (el.inert = false))
    body.style.overflow = prevOverflow
    if (byHand) {
      body.style.paddingRight = prevPadding
      dialog.style.right = prevRight
      html.style.removeProperty("--page-gutter")
    } else if (keepGutter) html.style.setProperty("scrollbar-gutter", prevGutter)
  }
}

// Runs fn when the browser next has a moment to spare (and soon, at the
// latest). Returns how to call it off.
function whenIdle(fn: () => void) {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(fn, { timeout: 250 })
    return () => window.cancelIdleCallback(id)
  }
  const id = window.setTimeout(fn, 0)
  return () => window.clearTimeout(id)
}

// One piece of work, open: its card lifted off the board and brought up the
// middle of the screen, bigger and upright, with what it is and where it
// leads under it. The page behind fades away under a veil of its own colour.
//
// The card is one element, laid out at its open size, that starts out drawn
// exactly over its card on the board (the same middle, turn and size) and is
// animated from there to upright in the middle: transform only, which the
// browser runs on its own, between frames of the page. The card on the board
// is hidden meanwhile, and shown again once this one has gone back down onto
// it. The words fade in once it's up; then it plays.
//
// A modal dialog: focus moves into it a frame after the tap, Tab stays in
// it, and when it closes the board puts focus back on the card. The page
// behind is made inert and stops scrolling only once the card is up and its
// words are in, since doing that restyles the whole page, which would hold
// up the frames of anything moving.
export default function BoardOpen({
  item,
  place,
  reduced,
  onLift,
  onCover,
  onBack,
  onClosed,
  onGone,
}: {
  item: BoardItem
  // Where its card lies on the board right now (asked as it opens, and again
  // as it closes, in case the board has moved since)
  place: () => CardPlace | null
  reduced: boolean
  // The open card has taken over from the card on the board, which should
  // be hidden until it's given back
  onLift: () => void
  // The open card is back down exactly over the card on the board and stays
  // there a moment while its video fades (see close). The card on the board
  // should come back within reach, still hidden under it. Whatever would
  // move that card should call end first, which hands it back at once.
  onCover: (end: () => void) => void
  // The open card is back down where the card on the board is (or, with
  // reduced motion, has faded away) and has gone: the board shows its card
  onBack: () => void
  // The page behind is free again: the board puts focus back on its card.
  // (This may stay a moment longer, over that card: see onCover.)
  onClosed: () => void
  // This has gone, and the board can take it away
  onGone: () => void
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const veilRef = useRef<HTMLDivElement>(null)
  const roomRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const wordsRef = useRef<HTMLDivElement>(null)
  const bothRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const [landed, setLanded] = useState(false)
  const [playing, setPlaying] = useState(false)
  const closing = useRef(false)
  const unlock = useRef<(() => void) | null>(null)
  const openedAt = useRef(0)
  // A press on the page round the card (not on its words), which a click
  // then closes it from
  const pressed = useRef<{ t: number; touch: boolean } | null>(null)
  // The open card's place, upright in the middle of the screen, and whether
  // it's there now (so it can be measured again, if the window has changed)
  const home = useRef<DOMRect | null>(null)
  const atHome = useRef(false)
  const running = useRef<Animation[]>([])
  // The frames after it's back down (see close)
  const after = useRef(0)
  // Back down and lingering over its card on the board: how to hand that
  // card back at once
  const linger = useRef<(() => void) | null>(null)
  // The video it was showing as it closed, held and fading out on the way
  // down (see close)
  const fading = useRef<HTMLVideoElement | null>(null)
  const titleId = useId()
  const descId = useId()
  const { resolvedTheme } = useTheme()

  // The transform that draws the open card exactly over its card on the
  // board: moved to the same middle, turned the same and shrunk to its size
  const onBoard = useCallback(() => {
    const p = place()
    const h = home.current
    if (!p || !h || !h.width) return null
    const dx = p.x - (h.left + h.width / 2)
    const dy = p.y - (h.top + h.height / 2)
    return `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) rotate(${p.r.toFixed(3)}deg) scale(${(p.w / h.width).toFixed(4)})`
  }, [place])

  // Up: its words fade in
  const land = useCallback(() => {
    if (closing.current) return
    atHome.current = true
    setLanded(true)
  }, [])

  useLayoutEffect(() => {
    const card = cardRef.current
    const veil = veilRef.current
    const x = closeRef.current
    const room = roomRef.current
    const both = bothRef.current
    if (!card || !veil || !x || !room || !both) return
    openedAt.current = performance.now()
    // Measured before it's moved anywhere: where it ends up
    home.current = card.getBoundingClientRect()
    const from = reduced ? null : onBoard()
    const fadeIn = (el: Element, ms: number) =>
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: "ease-out" })
    if (from) {
      // Started here, as the open card is first put on the page, so its very
      // first frame is drawn over the card on the board, which goes in the
      // same frame. The browser draws it at its full size before it starts
      // moving, as it's going to grow to that.
      onLift()
      running.current = [
        card.animate([{ transform: from }, { transform: UPRIGHT }], { duration: OPEN_MS, easing: EASE }),
        fadeIn(veil, OPEN_MS),
        fadeIn(x, OPEN_MS),
      ]
    } else {
      running.current = [fadeIn(card, FADE_MS), fadeIn(veil, FADE_MS), fadeIn(x, FADE_MS)]
    }
    running.current[0].finished.then(land, () => {})

    // If the card and its words don't fit (a very short window), they
    // scroll, with a finger too. Otherwise nothing here moves under a
    // finger, not even the page behind, which isn't locked until the card
    // is up; and the card on its way up, partly off the screen, doesn't
    // make room for scrolling (or a scroll bar) as it goes. Measured as
    // they're laid out, not as they're drawn on the way.
    const fits = () => {
      const s = getComputedStyle(room)
      const space = room.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom)
      room.toggleAttribute("data-overflow", both.offsetHeight > space + 1)
    }
    fits()
    window.addEventListener("resize", fits)

    // Focus moves in a frame later: moved now, the browser would have to lay
    // the dialog out in the middle of the tap that opened it
    const raf = requestAnimationFrame(() => dialogRef.current?.focus({ preventScroll: true }))
    return () => {
      cancelAnimationFrame(raf)
      cancelAnimationFrame(after.current)
      window.removeEventListener("resize", fits)
      // Taken away while it lingered over its card on the board (another
      // card was opened): that card comes back now
      linger.current?.()
      running.current.forEach((a) => a.cancel())
      unlock.current?.()
      unlock.current = null
    }
    // Once, as it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A change of theme while it lingers hands its card back at once, before
  // the change is drawn: its video would come back, playing, in the other
  // theme. On its way down, that video (a new one, for the new theme) is
  // stopped and hidden as it comes, and the card shows its still. A video
  // with nothing else for the new theme (Macro's) stays the one it was
  // showing, held, and carries on fading out.
  useLayoutEffect(() => {
    if (linger.current) linger.current()
    else if (closing.current) {
      const video = cardRef.current?.querySelector("video")
      if (!video || video === fading.current) return
      video.pause()
      video.style.visibility = "hidden"
    }
  }, [resolvedTheme])

  // Once its words are in, the page behind is taken out of reach, when the
  // browser next has a moment: that restyles the whole page, so it's kept
  // clear of the frames the card lands in and its words fade in (it waits
  // for the end of their fade, or a little longer than the fade should take,
  // should its end not come). Then it plays (never with reduced motion).
  useEffect(() => {
    if (!landed) return
    const words = wordsRef.current
    let cancelIdle = () => {}
    let raf = 0
    let t = 0
    let done = false
    const lockThenPlay = () => {
      if (done) return
      done = true
      window.clearTimeout(t)
      cancelIdle = whenIdle(() => {
        const dialog = dialogRef.current
        if (closing.current || !dialog) return
        unlock.current ??= lockPage(dialog)
        if (!reduced) {
          raf = requestAnimationFrame(() => {
            if (!closing.current) setPlaying(true)
          })
        }
      })
    }
    const onFaded = (e: TransitionEvent) => {
      if (e.target === words && e.propertyName === "opacity") lockThenPlay()
    }
    words?.addEventListener("transitionend", onFaded)
    t = window.setTimeout(lockThenPlay, WORDS_MS + 100)
    return () => {
      done = true
      window.clearTimeout(t)
      words?.removeEventListener("transitionend", onFaded)
      cancelIdle()
      cancelAnimationFrame(raf)
    }
  }, [landed, reduced])

  // Back down onto the board, from wherever it's got to (it can be closed
  // while it's still on its way up), or with reduced motion, a fade
  const close = useCallback(() => {
    const card = cardRef.current
    const veil = veilRef.current
    const x = closeRef.current
    if (closing.current || !card || !veil || !x) return
    closing.current = true
    setPlaying(false)
    setLanded(false)
    // Read before the animations that got it here are stopped
    const now = getComputedStyle(card)
    const transform = now.transform === "none" ? UPRIGHT : now.transform
    const opacity = (el: Element) => Number(getComputedStyle(el).opacity)
    const cardO = Number(now.opacity)
    const veilO = opacity(veil)
    const xO = opacity(x)
    // How far up it had got, if it's still on its way (0 to 1)
    const rising = running.current[0]
    const progress =
      !atHome.current && rising?.playState === "running"
        ? Math.min(1, Number(rising.currentTime ?? OPEN_MS) / OPEN_MS)
        : 1
    // Up and still: measured again, in case the window has changed size
    if (atHome.current) home.current = card.getBoundingClientRect()
    const to = reduced ? null : onBoard()
    running.current.forEach((a) => a.cancel())
    const fadeOut = (el: Element, from: number, ms: number) =>
      el.animate([{ opacity: from }, { opacity: 0 }], { duration: ms, easing: "ease-out", fill: "forwards" })
    // Turned back on its way up, it takes as long going down as it had been
    // coming up (a little longer, if it had barely started)
    const turning = progress < 1
    const ms = to ? (turning ? Math.max(180, CLOSE_MS * progress) : CLOSE_MS) : FADE_MS
    const main = to
      ? card.animate([{ transform }, { transform: to }], {
          duration: ms,
          easing: turning ? TURN_BACK : EASE,
          fill: "forwards",
        })
      : fadeOut(card, cardO, FADE_MS)
    running.current = [main, fadeOut(veil, veilO, ms), fadeOut(x, xO, Math.min(ms, 200))]
    // If its video was showing, it still is, paused where it stopped (see
    // BoardVideo), and it stays just as it is through the fast part of the
    // way down (held where it had got to, if it was still fading in). It
    // fades out over the open card's still on the last, slow part of the
    // way, from VIDEO_OUT_AT, on the same curve as the card: it's all but
    // gone by the time the card looks still, its last, faint part runs on a
    // moment once the card is down, and then the card's handed back (see
    // below). Faded once the card was down, it changed the picture on a card
    // that had looked still for a while (Macro's count, stopped part way,
    // going back to the still's number). Set going now, with the rest, the
    // browser runs that fade on its own, so it carries on smoothly through
    // the frames the card lands in, which have the page behind to let go of.
    // (Fading it on the fast part of the way down, the card big, had the
    // browser blend a big video into those frames.) Not showing yet, it
    // never will now, even if it was just about to.
    const video = to ? card.querySelector("video") : null
    const showing = video ? opacity(video) : 0
    if (video && !showing) video.style.visibility = "hidden"
    if (video && showing) video.getAnimations().forEach((a) => a.cancel())
    const outAt = ms * VIDEO_OUT_AT
    const fade =
      video && showing
        ? video.animate([{ opacity: showing }, { opacity: 0 }], {
            delay: outAt,
            duration: ms + HAND_BACK_MS - outAt,
            easing: EASE,
            fill: "both",
          })
        : null
    if (fade) {
      running.current.push(fade)
      fading.current = video
    }
    // They start from the frame on screen now, where what they start from
    // was read. Left to start themselves, they'd start from the next one,
    // and hold it: the card would stop dead for a frame before going.
    const t = document.timeline.currentTime
    if (typeof t === "number") running.current.forEach((a) => (a.startTime = t))
    main.finished.then(
      () => {
        const dialog = dialogRef.current
        // Gives the card back to the board: gone in the same frame as the
        // card on the board comes back. Once the page is free as well, this
        // goes too.
        let back = false
        let free = false
        const handBack = () => {
          if (back) return
          back = true
          linger.current = null
          window.removeEventListener("scroll", handBack)
          window.removeEventListener("resize", handBack)
          card.style.visibility = "hidden"
          onBack()
          if (free) onGone()
        }
        // Its video still fading (see above), it lies over its card on the
        // board until that's done, then hands back. Meanwhile the card on
        // the board is back within reach, under it, and the pointer goes
        // through this to the page. It hands back at once if the page
        // scrolls or the window changes size, and the board has it hand
        // back before that card moves. For this it's put on the page, where
        // it's drawn now, rather than fixed over it: the browser scrolls the
        // page before this hears of it, and would leave the card behind for
        // a frame, while on the page it goes with it. (Kept the same height,
        // so the card stays where it is in it.)
        if (fade && fade.playState === "running" && dialog) {
          const height = dialog.offsetHeight
          dialog.style.position = "absolute"
          dialog.style.top = `${window.scrollY}px`
          dialog.style.bottom = "auto"
          dialog.style.height = `${height}px`
          dialog.style.pointerEvents = "none"
          linger.current = handBack
          onCover(handBack)
          // (Stopped short, it hands back all the same)
          fade.finished.then(handBack, handBack)
          window.addEventListener("scroll", handBack, { passive: true })
          window.addEventListener("resize", handBack)
        } else handBack()
        // The page behind is let go a frame later, and focus is put back on
        // the card a frame after that (and this taken away, unless it's
        // still fading: then it's only taken out of reach of the keyboard
        // and screen readers). Each has the browser restyle the page, so
        // each gets a frame of its own, rather than all of it landing on the
        // frame the card comes down in.
        after.current = requestAnimationFrame(() => {
          unlock.current?.()
          unlock.current = null
          after.current = requestAnimationFrame(() => {
            onClosed()
            free = true
            if (back) onGone()
            else if (dialog) dialog.inert = true
          })
        })
      },
      () => {},
    )
  }, [onBack, onBoard, onClosed, onCover, onGone, reduced])

  // Escape closes it; Tab goes round what's in it
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (closing.current) return
      if (e.key === "Escape") {
        e.preventDefault()
        close()
        return
      }
      if (e.key !== "Tab") return
      const dialog = dialogRef.current
      if (!dialog) return
      const stops = Array.from(dialog.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"))
      if (!stops.length) return
      const first = stops[0]
      const last = stops[stops.length - 1]
      const at = document.activeElement
      const inside = at instanceof Node && dialog.contains(at)
      if (e.shiftKey && (!inside || at === first || at === dialog)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (!inside || at === last)) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [close])

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      tabIndex={-1}
      // No click spark (see ClickSpark): a click on the page round the card
      // closes it, and a spark would size its full-screen canvas and draw it
      // again on every frame of the card's way back down. (None anywhere on
      // the page, either, while this is on it.)
      data-no-spark
      // Nothing here zooms, and nothing moves under a finger (but see the
      // room below): a finger on it doesn't scroll the page behind
      className="fixed inset-0 z-[60] touch-none outline-none"
    >
      {/* The page fades away under a veil of its own colour, faded in by
          its opacity alone */}
      <div ref={veilRef} aria-hidden="true" className="absolute inset-0 bg-background" />

      {/* The card and its words, in the middle of the screen. A click
          anywhere but on the words closes it. If they don't fit, they
          scroll, from their top. */}
      <div
        ref={roomRef}
        onPointerDown={(e) => {
          pressed.current = wordsRef.current?.contains(e.target as Node)
            ? null
            : { t: performance.now(), touch: e.pointerType === "touch" }
        }}
        onClick={(e) => {
          const p = pressed.current
          pressed.current = null
          if (!p || wordsRef.current?.contains(e.target as Node)) return
          // The second click of a double click on the card, or the second
          // tap of a double tap, isn't a request to close it again
          if (e.detail > 1 || (p.touch && p.t - openedAt.current < DOUBLE_TAP_MS)) return
          close()
        }}
        className={cn(
          "absolute inset-0 flex overflow-hidden overflow-clip overscroll-contain py-6 data-[overflow]:overflow-y-auto",
          // In the middle, unless that would cut off its top (where a
          // browser can't say "safe", simply in the middle)
          "items-center justify-center [align-items:safe_center] [justify-content:safe_center]",
          "touch-none data-[overflow]:touch-pan-y",
        )}
      >
        <div
          ref={bothRef}
          className={cn(
            "flex shrink-0 flex-col items-start",
            "[@media(max-height:480px)_and_(min-width:540px)]:flex-row [@media(max-height:480px)_and_(min-width:540px)]:items-end [@media(max-height:480px)_and_(min-width:540px)]:gap-6",
          )}
        >
          <div
            ref={cardRef}
            className={cn("relative shrink-0 will-change-transform [container-type:inline-size]", CARD_WIDTH)}
          >
            <div aria-hidden="true" className={cn("absolute inset-0", CARD_RADIUS, SHADOW)} />
            <BoardCardFace item={item} playing={playing} holdOnStop width={720} priority />
          </div>

          {/* What it is and where it leads: under the card, side by side
              when there's room for that, or one above the other */}
          <div
            ref={wordsRef}
            className={cn(
              "mt-4 shrink-0 text-sm [container-type:inline-size] sm:mt-5 [@media(max-height:480px)_and_(min-width:540px)]:mt-0",
              WORDS_WIDTH,
              "transition-opacity ease-out",
              landed ? "opacity-100 duration-300" : "opacity-0 duration-150",
            )}
          >
            <div className="flex flex-col items-start gap-3 [@container(min-width:28rem)]:flex-row [@container(min-width:28rem)]:items-center [@container(min-width:28rem)]:justify-between [@container(min-width:28rem)]:gap-6">
              <div className="min-w-0">
                <p>
                  <span id={titleId} className="font-medium">
                    {item.company}
                  </span>{" "}
                  <span className="text-muted-foreground">{kindLabel(item)}</span>
                </p>
                <p id={descId} className="text-muted-foreground">
                  {item.subtitle}
                </p>
              </div>
              <CardActionLink item={item} draggable={false} />
            </div>
          </div>
        </div>
      </div>

      <button
        ref={closeRef}
        type="button"
        onClick={close}
        aria-label="Close"
        title="Close"
        className={cn(
          "absolute right-3 top-[max(0.75rem,env(safe-area-inset-top))] flex h-8 w-8 items-center justify-center rounded-full sm:right-4 sm:top-4",
          "bg-white/90 text-muted-foreground ring-1 ring-black/[0.08] transition-colors dark:bg-neutral-900/90 dark:ring-white/10",
          "[@media(hover:hover)]:hover:text-foreground",
          "outline-none focus-visible:ring-2 focus-visible:ring-ring",
        )}
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>,
    document.body,
  )
}
