// The reel's videos (make-reel.py): records a page frame by frame, with
// time under our control: every CSS animation and transition is paused and
// set to where it would be at each frame, and scripted events fire on frame
// times. Usage:
//   node scripts/capture.cjs config.json
// (Playwright from NODE_PATH; Chrome itself, so no browser download)
// config: { url, viewport:{width,height}, scale, clip: selector, setup: js
//   (async fn body run once), events: [[ms, js], ...], duration, fps, out }
const { chromium } = require("playwright")
const fs = require("fs")

;(async () => {
  const cfg = JSON.parse(fs.readFileSync(process.argv[2], "utf8"))
  const fps = cfg.fps ?? 30
  const b = await chromium.launch({ channel: "chrome" })
  const p = await b.newPage({ viewport: cfg.viewport, deviceScaleFactor: cfg.scale ?? 2 })
  await p.goto(cfg.url, { waitUntil: "networkidle" })
  await p.evaluate(() => document.fonts.ready)
  if (cfg.setup) await p.evaluate(`(async () => { ${cfg.setup} })()`)
  await p.evaluate((events) => {
    window.__events = events.map(([t, js]) => ({ t, fn: new Function(js), done: false }))
    window.__seen = new Map()
    window.__step = (now) => {
      for (const e of window.__events)
        if (!e.done && e.t <= now) {
          e.done = true
          e.fn()
        }
      for (const a of document.getAnimations()) {
        if (!window.__seen.has(a)) window.__seen.set(a, now)
        a.pause()
        a.currentTime = now - window.__seen.get(a)
      }
    }
  }, cfg.events ?? [])
  const el = await p.$(cfg.clip)
  const box = await el.boundingBox()
  fs.mkdirSync(cfg.out, { recursive: true })
  const n = Math.round((cfg.duration / 1000) * fps)
  for (let f = 0; f < n; f++) {
    await p.evaluate((now) => window.__step(now), (f * 1000) / fps)
    await p.screenshot({ path: `${cfg.out}/${String(f).padStart(4, "0")}.png`, clip: box })
  }
  await b.close()
  console.log(n, "frames", box)
})()
