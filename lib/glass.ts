// The lens for liquid glass (components/site/glass-pill.tsx): a
// displacement map for a pill of glass w by h, whose rim is a rounded bevel
// `bevel` px wide. Through the flat middle you see straight through; across
// the bevel the surface curves away, and the steeper it gets towards the
// edge, the further back in it looks, so what's behind the pill is squeezed
// out towards its rim and bent round it, as through the edge of a thick
// lens.
//
// Red holds the sideways shift and green the up-and-down, both around mid
// grey (no shift); the strongest shift is 1, to be scaled by the filter.

export function lensMap(w: number, h: number, bevel: number, scale = 1): string {
  const W = Math.max(1, Math.round(w * scale))
  const H = Math.max(1, Math.round(h * scale))
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext("2d")
  if (!ctx) return ""
  const img = ctx.createImageData(W, H)
  const d = img.data
  const r = h / 2
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      // The point, in the pill's own px, and the nearest point on its spine
      const x = (i + 0.5) / scale
      const y = (j + 0.5) / scale
      const cx = Math.min(Math.max(x, r), w - r)
      const dx = x - cx
      const dy = y - r
      const len = Math.hypot(dx, dy) || 1
      // How far in from the edge, and so where on the bevel
      const depth = r - len
      let sx = 0
      let sy = 0
      if (depth > 0 && depth < bevel) {
        // 1 at the edge, 0 where the bevel meets the flat. The slope of a
        // rounded (squircle) bevel, steepest at the edge, eased so it has
        // no hard line where it starts
        const u = 1 - depth / bevel
        const slope = Math.pow(u, 2.2) * (3 - 2 * u)
        // Look back in, across the edge's normal: the backdrop a filter
        // gets stops at the pill's edge, so there's nothing to see beyond it
        sx = -(dx / len) * slope
        sy = -(dy / len) * slope
      }
      const k = (j * W + i) * 4
      d[k] = 128 + Math.round(sx * 127)
      d[k + 1] = 128 + Math.round(sy * 127)
      d[k + 2] = 128
      d[k + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL()
}
