import { REACH, poseKeyframes } from "./pose"

// The scrubber's thumbnails: fixed sizes, so the playhead's travel can be
// written into its keyframes. The pitch is wide enough to land a fingertip on
// the one you mean.
export const THUMB_W = 24
export const THUMB_GAP = 10
export const THUMB_STEP = THUMB_W + THUMB_GAP

// Everything the ribbon needs beyond Tailwind, in one stylesheet. It's built
// here rather than written as a CSS file because the cards' keyframes come
// from the pose table in pose.ts, which the fallback in strip.ts reads too.
// It's the same string on the server and in the browser, so it hydrates.
//
// The scroll-driven animations are switched off by data-rbn-js on the band,
// which index.tsx sets while the engine in strip.ts writes the poses itself:
// in a browser without scroll-driven animations, and while the cards' faces
// slide on or off the table.
export function ribbonCss(count: number) {
  const travel = Math.max(0, count - 1) * THUMB_STEP
  const range = `cover calc(50% - ${REACH} * var(--rbn-step)) cover calc(50% + ${REACH} * var(--rbn-step))`
  return `
.rbn-band {
  /* Cards are about three quarters of a phone's width, so the neighbours
     peek in at both sides, and 340px on anything wider */
  --card-w: clamp(208px, 72vw, 340px);
  /* Tight on a phone, so the neighbours show; more air on a wide screen */
  --gap: clamp(14px, 4vw, 40px);
  --rbn-step: calc(var(--card-w) + var(--gap));
}
/* On a short screen (a small phone, or one with its browser's bars showing)
   the cards are smaller, so the card, what it is, its button and the
   scrubber all fit above the site's floating dock at once. 300px is about
   what sits under a card on a phone, the dock included; cards are 4:5, so
   what's left of the height times 0.8 is as wide as one can be. (Only where
   svh is understood: a custom property that uses a unit the browser doesn't
   know would leave the cards no width.) */
@supports (height: 100svh) {
  .rbn-band {
    --card-w: clamp(200px, min(72vw, calc((100svh - 300px) * 0.8)), 340px);
  }
}

.rbn-strip {
  scrollbar-width: none;
  /* A swipe that hits the end of the strip stops there, rather than
     carrying on into the page or the browser's back gesture */
  overscroll-behavior-x: contain;
}
.rbn-strip::-webkit-scrollbar {
  display: none;
}
.rbn-strip[data-dragging],
.rbn-strip[data-dragging] * {
  cursor: grabbing !important;
}

/* The row of cards. Anything sticking out past its ends is cut off, so the
   cards sliding in from the right as they're dealt don't stretch how far
   the strip scrolls, which would have it laid out again every frame. Its
   ends are half a strip of bare table, so nothing that's meant to show is
   ever out there. */
.rbn-track {
  overflow-x: clip;
}

/* Turning about a point low on the card, so a card leaning out swings its
   top further than its foot */
.rbn-pose {
  transform-origin: 50% 70%;
}

/* The first time the strip comes into view the cards slide in from the
   right, one after another, from the left of the screen: the first card
   first, or after drawing, the card two before the one that was in the
   middle (--rbn-at), so the cards on screen don't wait on ones off it */
.rbn-intro {
  transition:
    transform 1100ms cubic-bezier(0.16, 1, 0.3, 1),
    opacity 450ms ease-out;
  transition-delay: calc(max(0, var(--rbn-rank, 0) - max(0, var(--rbn-at, 0) - 2)) * 75ms);
}
.rbn-band:not([data-dealt]) .rbn-intro {
  transform: translate3d(min(80vw, 720px), 0, 0) rotate(9deg);
  opacity: 0;
}

/* Drawing: the cards are swept off the table to the right, accelerating
   away, the one at the right of the screen first (two past the middle, and
   any further along with it), so there's room to draw anywhere. Done deals
   them back in as they first came. */
.rbn-band[data-drawing] .rbn-intro {
  transform: translate3d(min(80vw, 720px), 0, 0) rotate(9deg);
  opacity: 0;
  transition:
    transform 600ms cubic-bezier(0.55, 0, 0.85, 0.35),
    opacity 300ms ease-in;
  transition-delay:
    calc(max(0, var(--rbn-at, 0) + 2 - var(--rbn-rank, 0)) * 40ms),
    calc(max(0, var(--rbn-at, 0) + 2 - var(--rbn-rank, 0)) * 40ms + 200ms);
}
/* While drawing, a finger on the band draws rather than scrolling the page,
   and the strip is out of reach: no finger, mouse or wheel lands on it (so
   it needs no telling about touch itself), and once its cards have gone (a
   second covers the last of them) it's hidden, out of the keyboard's and a
   screen reader's reach too. Both of these pass down the strip cheaply;
   making it inert, or changing a scroller's own overflow, would have every
   card's style and the strip's layout worked out afresh just as the cards
   start to go, and drop frames on a slow phone. */
.rbn-band[data-drawing] {
  touch-action: none;
}
.rbn-band[data-drawing] .rbn-strip {
  pointer-events: none;
  visibility: hidden;
  transition: visibility 0s linear 1s;
}

/* The bare table is for drawing on, with a mouse or a pen: a pencil over it */
@media (hover: hover) and (pointer: fine) {
  .rbn-band {
    cursor:
      url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='white' stroke='black' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z'/%3E%3Cpath d='m15 5 4 4'/%3E%3C/svg%3E")
        2 22,
      crosshair;
  }
}

/* A mouse over a card lifts it a touch */
.rbn-card {
  transition: transform 450ms cubic-bezier(0.22, 1, 0.36, 1);
}
@media (hover: hover) {
  .rbn-strip:not([data-dragging]) .rbn-card:hover {
    transform: translate3d(0, -6px, 0);
  }
}

/* Keyboard focus is ringed round the card's face rather than its button, so
   the ring travels with the face as it's dealt in (the button itself never
   moves), instead of circling an empty place on the table */
.rbn-card:focus-visible {
  outline: none;
}
.rbn-card:focus-visible .rbn-intro {
  box-shadow:
    0 0 0 4px hsl(var(--background)),
    0 0 0 6px hsl(var(--ring));
}

/* The round buttons under the strip: the hover's grey fades in on a layer
   of its own (an opacity transition, which runs on the compositor), so the
   fade doesn't repaint the band of table around the button every frame. It
   sits under the icon, inside the button (which is isolated for it). */
.rbn-hover::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  background: hsl(var(--muted));
  opacity: 0;
  transition: opacity 150ms ease-out;
}
@media (hover: hover) {
  .rbn-hover:not([aria-disabled="true"]):hover::before {
    opacity: 1;
  }
}

/* Words under the strip change with a small fade and rise */
@keyframes rbn-rise {
  from {
    opacity: 0;
    transform: translate3d(0, 6px, 0);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
.rbn-rise {
  animation: rbn-rise 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@media (prefers-reduced-motion: reduce) {
  .rbn-intro,
  .rbn-card,
  .rbn-hover::before {
    transition: none;
  }
  .rbn-band:not([data-dealt]) .rbn-intro {
    transform: none;
    opacity: 1;
  }
  /* Drawing: the cards simply go, and come back */
  .rbn-band[data-drawing] .rbn-intro,
  .rbn-band[data-drawing] .rbn-strip {
    transition: none;
  }
  .rbn-band[data-drawing] .rbn-intro {
    transform: none;
    opacity: 0;
  }
  .rbn-strip .rbn-card:hover {
    transform: none;
  }
  .rbn-rise {
    animation: none;
  }
}

/* Each card's pose and veil follow its own position in the strip (a view
   timeline on the card's slot, which never moves itself; the empty place at
   the end has one too), and the scrubber's playhead follows the strip's
   scroll position */
@supports (animation-timeline: view()) and (timeline-scope: --a) {
  .rbn-band:not([data-rbn-js]) {
    timeline-scope: --rbn-strip;
  }
  .rbn-band:not([data-rbn-js]) .rbn-strip {
    scroll-timeline: --rbn-strip inline;
  }
  .rbn-band:not([data-rbn-js]) .rbn-item,
  .rbn-band:not([data-rbn-js]) .rbn-end {
    view-timeline: --rbn-card inline;
  }
  .rbn-band:not([data-rbn-js]) .rbn-pose {
    animation: rbn-pose linear both;
    animation-timeline: --rbn-card;
    animation-range: ${range};
  }
  .rbn-band:not([data-rbn-js]) .rbn-veil {
    animation: rbn-veil linear both;
    animation-timeline: --rbn-card;
    animation-range: ${range};
  }
  .dark .rbn-band:not([data-rbn-js]) .rbn-veil {
    animation-name: rbn-veil-dark;
  }
  .rbn-band:not([data-rbn-js]) .rbn-playhead {
    animation: rbn-playhead linear both;
    animation-timeline: --rbn-strip;
  }
  /* With reduced motion the cards only dim as they leave the middle */
  @media (prefers-reduced-motion: reduce) {
    .rbn-band:not([data-rbn-js]) .rbn-pose {
      animation: none;
    }
  }
}

${poseKeyframes()}
@keyframes rbn-playhead {
  from {
    transform: translate3d(0, 0, 0);
  }
  to {
    transform: translate3d(${travel}px, 0, 0);
  }
}
`
}
