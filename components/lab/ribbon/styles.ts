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
// which strip.ts sets when it has to write the poses itself (a browser
// without scroll-driven animations).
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
   right, one after another */
.rbn-intro {
  transition:
    transform 1100ms cubic-bezier(0.16, 1, 0.3, 1),
    opacity 450ms ease-out;
  transition-delay: calc(var(--rbn-rank, 0) * 75ms);
}
.rbn-band:not([data-dealt]) .rbn-intro {
  transform: translate3d(min(80vw, 720px), 0, 0) rotate(9deg);
  opacity: 0;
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

/* Previous and Next: the hover's grey fades in on a layer of its own (an
   opacity transition, which runs on the compositor), so the fade doesn't
   repaint the band of table around the button every frame. It sits under
   the arrow, inside the button (which is isolated for it). */
.rbn-step::before {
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
  .rbn-step:not([aria-disabled="true"]):hover::before {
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
  .rbn-step::before {
    transition: none;
  }
  .rbn-band:not([data-dealt]) .rbn-intro {
    transform: none;
    opacity: 1;
  }
  .rbn-strip .rbn-card:hover {
    transform: none;
  }
  .rbn-rise {
    animation: none;
  }
}

/* Each card's pose and veil follow its own position in the strip (a view
   timeline on the card's slot, which never moves itself), and the
   scrubber's playhead follows the strip's scroll position */
@supports (animation-timeline: view()) and (timeline-scope: --a) {
  .rbn-band:not([data-rbn-js]) {
    timeline-scope: --rbn-strip;
  }
  .rbn-band:not([data-rbn-js]) .rbn-strip {
    scroll-timeline: --rbn-strip inline;
  }
  .rbn-band:not([data-rbn-js]) .rbn-item {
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
