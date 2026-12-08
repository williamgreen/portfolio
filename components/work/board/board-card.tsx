"use client"

import { memo, useCallback, type CSSProperties } from "react"
import { cn } from "@/lib/utils"
import BoardCardFace, { CARD_RADIUS, type BoardItem } from "./board-card-face"
import type { Spot } from "./layout"

// What a card tells the board about, and how the board gets hold of its
// elements to move them. The board makes one of these, once, so a card only
// draws itself again when its own props change (it starts or stops playing).
export interface CardEvents {
  setCard: (i: number, el: HTMLLIElement | null) => void
  setLift: (i: number, el: HTMLDivElement | null) => void
  setButton: (i: number, el: HTMLButtonElement | null) => void
  open: (i: number, e: React.MouseEvent) => void
  key: (i: number, e: React.KeyboardEvent) => void
  focus: (i: number, e: React.FocusEvent) => void
  blur: (i: number, e: React.FocusEvent) => void
  // Its video has started playing
  started: (i: number) => void
}

// A card at rest: a hairline ring and a soft, low shadow. In the dark the
// ring is light, so the card's edge doesn't melt into the board.
const REST_SHADOW = cn(
  "shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.05),0_8px_20px_-10px_rgb(0_0_0/0.16)]",
  "dark:shadow-[0_0_0_1px_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.4),0_10px_24px_-10px_rgb(0_0_0/0.7)]",
)

// Picked up: a deeper, softer shadow, further below, faded in over the rest
const LIFT_SHADOW = cn(
  "shadow-[0_18px_36px_-14px_rgb(0_0_0/0.3),0_6px_14px_-6px_rgb(0_0_0/0.12)]",
  "dark:shadow-[0_20px_40px_-12px_rgb(0_0_0/0.75),0_6px_14px_-6px_rgb(0_0_0/0.5)]",
)

// What a card is called, to a screen reader: "Macro, app: A simple calorie
// tracker"
export function cardName(item: BoardItem) {
  const kind = item.kind === "app" ? "app" : "case study"
  return `${item.company}, ${kind}: ${item.subtitle.replace(/\.$/, "")}`
}

// One piece of work lying on the board: the card, its resting shadow and the
// deeper shadow it gets when it's picked up, each on an element of its own,
// so that neither shadow is drawn again while the card's content plays.
//
// Until the page's script runs it's put in its place by CSS, from its spot in
// the layout that fits the board (the phone's, or the desktop's on a board
// 440px or more across); then the engine moves it with a transform of its
// own. Memoised: when another card starts playing, only the two cards whose
// playing changed are drawn again.
export const BoardCard = memo(function BoardCard({
  item,
  i,
  narrow,
  wide,
  cards,
  playing,
  width,
  priority,
  on,
}: {
  item: BoardItem
  i: number
  // Its spot in each layout, and each layout's card width (share of the board)
  narrow: Spot
  wide: Spot
  cards: { narrow: number; wide: number }
  playing: boolean
  // The widest it's drawn (px), for picking image sizes
  width: number
  priority?: boolean
  on: CardEvents
}) {
  // The same each time it draws, so the face (which only draws itself again
  // when its own props change) doesn't draw again with it
  const started = useCallback(() => on.started(i), [on, i])
  return (
    <li
      ref={(el) => on.setCard(i, el)}
      data-board-card={i}
      className={cn(
        "absolute left-0 top-0 will-change-transform [container-type:inline-size]",
        // Which spot: the phone's, or on a wider board the desktop's
        "[--x:var(--nx)] [--y:var(--ny)] [--r:var(--nr)] [--w:var(--narrow-w)] [z-index:var(--nz)]",
        "[@container_board_(min-width:440px)]:[--x:var(--wx)] [@container_board_(min-width:440px)]:[--y:var(--wy)]",
        "[@container_board_(min-width:440px)]:[--r:var(--wr)] [@container_board_(min-width:440px)]:[--w:var(--wide-w)]",
        "[@container_board_(min-width:440px)]:[z-index:var(--wz)]",
        // Its middle on the spot, then turned about its middle
        "w-[calc(var(--w)*100cqw)] [transform:translate(calc(var(--x)*100cqw_-_50%),calc(var(--y)*100cqh_-_50%))_rotate(var(--r))]",
        // A finger moving up or down scrolls the page; one resting on the
        // card for a moment picks it up. Pressed and held, it brings up no
        // callout of its own on iOS.
        "touch-pan-y touch-pinch-zoom [-webkit-touch-callout:none]",
        // While drawing with a finger, the cards let it through to the board
        "group-data-[drawing]/board:pointer-events-none",
      )}
      style={
        {
          "--nx": narrow.x,
          "--ny": narrow.y,
          "--nr": `${narrow.r}deg`,
          "--nz": narrow.z,
          "--wx": wide.x,
          "--wy": wide.y,
          "--wr": `${wide.r}deg`,
          "--wz": wide.z,
          "--narrow-w": cards.narrow,
          "--wide-w": cards.wide,
        } as CSSProperties
      }
    >
      <div
        ref={(el) => on.setLift(i, el)}
        aria-hidden="true"
        className={cn(
          "pointer-events-none invisible absolute inset-0 opacity-0 will-change-[opacity]",
          CARD_RADIUS,
          LIFT_SHADOW,
        )}
      />
      <div aria-hidden="true" className={cn("pointer-events-none absolute inset-0", CARD_RADIUS, REST_SHADOW)} />
      <button
        ref={(el) => on.setButton(i, el)}
        type="button"
        aria-label={cardName(item)}
        onClick={(e) => on.open(i, e)}
        onKeyDown={(e) => on.key(i, e)}
        onFocus={(e) => on.focus(i, e)}
        onBlur={(e) => on.blur(i, e)}
        className={cn(
          // A hand, closed while a card is in hand (only where there's a
          // pointer to show: see the board's cursor)
          "relative block w-full cursor-grab outline-none [@media(hover:hover)]:group-data-[holding]/board:cursor-grabbing",
          CARD_RADIUS,
          // The focus ring follows the card's corners, and its turn
          "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-ring",
        )}
      >
        {/* What's on the card ignores the pointer (everything in the face
            inherits this), so a press always lands on the card itself. A
            finger's touches all go to whatever it first landed on, and a
            card's video goes as soon as the card is picked up (nothing plays
            while one's in hand): had the finger landed on the video, the rest
            of its touches would go to an element no longer on the page, where
            the board couldn't stop them scrolling the page instead of moving
            the card. (Set on the face rather than as a rule for everything
            inside the button: a rule for every element is checked against
            every element the browser restyles, on any frame.) */}
        <BoardCardFace
          item={item}
          playing={playing}
          onPlaying={started}
          width={width}
          priority={priority}
          className="pointer-events-none"
        />
      </button>
    </li>
  )
})
