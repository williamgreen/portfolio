// The ideas for the homepage's work section, each tried out in place on its
// own lab page
export const CONCEPTS = [
  {
    id: "fan",
    name: "Fan",
    href: "/lab/fan",
    blurb: "A hand of cards fanned across a dotted table. Swipe to turn it, and the card at the front plays. Draw on the table.",
  },
  {
    id: "desk",
    name: "Desk",
    href: "/lab/desk",
    blurb: "Cards strewn across a desk. Pick any of them up and throw it, tidy them into a grid, doodle round them.",
  },
  {
    id: "ribbon",
    name: "Ribbon",
    href: "/lab/ribbon",
    blurb: "One long strip you scroll through like any other. Each card straightens up and plays as it passes the middle.",
  },
  {
    id: "stage",
    name: "Stage",
    href: "/lab/stage",
    blurb: "Closest to the reference: one big preview that slides from piece to piece, with an index of everything below it.",
  },
] as const

export type ConceptId = (typeof CONCEPTS)[number]["id"]
