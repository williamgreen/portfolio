// My mark: four dots in a diamond, as on my avatar (and my chest). Drawn in
// the current text colour, filling its box edge to edge.
export const DIAMOND_DOTS = [
  [50, 14.74],
  [85.26, 50],
  [50, 85.26],
  [14.74, 50],
] as const
export const DIAMOND_R = 14.74

export function Diamond({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={`shrink-0 ${className}`}>
      {DIAMOND_DOTS.map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={DIAMOND_R} fill="currentColor" />
      ))}
    </svg>
  )
}

// The mark as it's shown: in the text colour, and pointed at, a flash
// through bright colours (see .dot-flash)
export function Dot({ className = "" }: { className?: string }) {
  return <Diamond className={`dot-flash text-foreground ${className}`} />
}
