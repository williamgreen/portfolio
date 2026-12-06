"use client"

import { useCallback, useEffect, useRef, useState, type RefObject } from "react"

// Pens for drawing on the work table. The first follows the text colour, so it
// shows up in dark mode too.
export const INKS = [
  { id: "ink", label: "Pencil", color: null },
  { id: "blue", label: "Blue", color: "#2563EB" },
  { id: "red", label: "Red", color: "#EF4444" },
  { id: "yellow", label: "Yellow", color: "#F5B400" },
] as const
export type InkId = (typeof INKS)[number]["id"]

const STORAGE_KEY = "work-table-doodles"
const MAX_POINTS = 20000

// A line, as x, y pairs. x is measured from the table's centre line, so a
// drawing stays put over the cards when the window changes width.
interface Stroke {
  ink: InkId
  w: number
  p: number[]
}

function load(): Stroke[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")
    return Array.isArray(saved) ? saved.filter((s) => s && Array.isArray(s.p)) : []
  } catch {
    return []
  }
}

function save(strokes: Stroke[]) {
  // Keeps the newest lines if there are too many to hold on to
  let total = 0
  let from = strokes.length
  while (from > 0 && total + strokes[from - 1].p.length <= MAX_POINTS * 2) total += strokes[--from].p.length
  const kept = strokes.slice(from).map((s) => ({ ...s, p: s.p.map((v) => Math.round(v * 10) / 10) }))
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(kept))
  } catch {
    // Storage full or off: the drawing just won't be there next time
  }
}

// Smooth lines: each new point bends the line through the midpoints of the
// last ones rather than joining them with corners
function drawFrom(ctx: CanvasRenderingContext2D, p: number[], from: number) {
  const n = p.length / 2
  if (n === 1) {
    ctx.beginPath()
    ctx.arc(p[0], p[1], ctx.lineWidth / 2, 0, Math.PI * 2)
    ctx.fill()
    return
  }
  ctx.beginPath()
  const start = Math.max(1, from)
  for (let i = start; i < n; i++) {
    const x0 = p[(i - 1) * 2]
    const y0 = p[(i - 1) * 2 + 1]
    const x1 = p[i * 2]
    const y1 = p[i * 2 + 1]
    const mx = (x0 + x1) / 2
    const my = (y0 + y1) / 2
    if (i === 1) {
      ctx.moveTo(x0, y0)
      ctx.lineTo(mx, my)
    } else {
      const xp = p[(i - 2) * 2]
      const yp = p[(i - 2) * 2 + 1]
      ctx.moveTo((xp + x0) / 2, (yp + y0) / 2)
      ctx.quadraticCurveTo(x0, y0, mx, my)
    }
  }
  ctx.stroke()
}

export function useDoodles(tableRef: RefObject<HTMLElement | null>, canvasRef: RefObject<HTMLCanvasElement | null>) {
  const strokes = useRef<Stroke[]>([])
  const current = useRef<Stroke | null>(null)
  // The drawing as it was before the last rub-out, so undo can bring it back
  const cleared = useRef<Stroke[] | null>(null)
  const [count, setCount] = useState(0)
  const [canUndo, setCanUndo] = useState(false)
  const [ink, setInk] = useState<InkId>("ink")
  const inkRef = useRef(ink)
  inkRef.current = ink
  // The pencil's colour is the table's text colour, looked up when a line
  // starts or the whole drawing is redrawn rather than on every move
  const pencil = useRef("#000")
  const readPencil = useCallback(() => {
    if (tableRef.current) pencil.current = getComputedStyle(tableRef.current).color
  }, [tableRef])

  const style = useCallback(
    (ctx: CanvasRenderingContext2D, s: Stroke) => {
      const color = INKS.find((i) => i.id === s.ink)?.color ?? pencil.current
      ctx.strokeStyle = color
      ctx.fillStyle = color
      ctx.lineWidth = s.w
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
    },
    [],
  )

  const redraw = useCallback(() => {
    const canvas = canvasRef.current
    const table = tableRef.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !table || !ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    const w = table.clientWidth
    const h = table.clientHeight
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    readPencil()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    // Origin on the centre line, in CSS pixels
    ctx.setTransform(dpr, 0, 0, dpr, (w / 2) * dpr, 0)
    for (const s of strokes.current) {
      style(ctx, s)
      drawFrom(ctx, s.p, 0)
    }
  }, [canvasRef, tableRef, style, readPencil])

  useEffect(() => {
    const table = tableRef.current
    if (!table) return
    strokes.current = load()
    setCount(strokes.current.length)
    setCanUndo(strokes.current.length > 0)
    const ro = new ResizeObserver(() => redraw())
    ro.observe(table)
    // Switching between light and dark (a class on <html>) changes the
    // pencil's colour
    const mo = new MutationObserver(() => redraw())
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [tableRef, redraw])

  const local = useCallback(
    (e: PointerEvent) => {
      const r = tableRef.current!.getBoundingClientRect()
      return [e.clientX - r.left - r.width / 2, e.clientY - r.top] as const
    },
    [tableRef],
  )

  const begin = useCallback(
    (e: PointerEvent) => {
      const ctx = canvasRef.current?.getContext("2d")
      if (!ctx) return
      readPencil()
      const [x, y] = local(e)
      const w = inkRef.current === "yellow" ? 7 : e.pointerType === "pen" ? 1.5 + e.pressure * 3 : 3
      const s: Stroke = { ink: inkRef.current, w, p: [x, y] }
      current.current = s
      strokes.current.push(s)
      style(ctx, s)
      drawFrom(ctx, s.p, 0)
    },
    [canvasRef, local, style, readPencil],
  )

  const extend = useCallback(
    (e: PointerEvent) => {
      const s = current.current
      const ctx = canvasRef.current?.getContext("2d")
      if (!s || !ctx) return
      const from = s.p.length / 2
      // Every point the pointer passed through since the last frame, not just
      // the last one, so quick lines stay smooth
      const events = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : []
      for (const ev of events.length ? events : [e]) {
        const [x, y] = local(ev)
        const lx = s.p[s.p.length - 2]
        const ly = s.p[s.p.length - 1]
        if (Math.abs(x - lx) + Math.abs(y - ly) < 1) continue
        s.p.push(x, y)
      }
      style(ctx, s)
      drawFrom(ctx, s.p, from)
    },
    [canvasRef, local, style],
  )

  const end = useCallback(() => {
    if (!current.current) return
    current.current = null
    save(strokes.current)
    setCount(strokes.current.length)
    setCanUndo(true)
  }, [])

  const clear = useCallback(() => {
    if (strokes.current.length) cleared.current = strokes.current
    strokes.current = []
    current.current = null
    save([])
    setCount(0)
    setCanUndo(cleared.current !== null)
    redraw()
  }, [redraw])

  // Takes back the last line, or once they're all gone, the last rub-out
  const undo = useCallback(() => {
    if (current.current) return
    if (strokes.current.length) strokes.current = strokes.current.slice(0, -1)
    else if (cleared.current) {
      strokes.current = cleared.current
      cleared.current = null
    } else return
    save(strokes.current)
    setCount(strokes.current.length)
    setCanUndo(strokes.current.length > 0 || cleared.current !== null)
    redraw()
  }, [redraw])

  return { begin, extend, end, clear, undo, canUndo, count, ink, setInk }
}
