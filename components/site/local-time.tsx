"use client"

import { useEffect, useState } from "react"

// The time in Bristol, to the minute. Filled in once the page is running, so
// the server's clock never disagrees with the visitor's.
const FORMAT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  hour: "2-digit",
  minute: "2-digit",
})

export default function LocalTime() {
  const [now, setNow] = useState<string | null>(null)

  useEffect(() => {
    const tick = () => setNow(FORMAT.format(new Date()))
    tick()
    // On the minute, then every minute
    let interval = 0
    const timeout = window.setTimeout(() => {
      tick()
      interval = window.setInterval(tick, 60_000)
    }, 60_000 - (Date.now() % 60_000))
    return () => {
      window.clearTimeout(timeout)
      window.clearInterval(interval)
    }
  }, [])

  return (
    <span className="tabular-nums">
      Bristol{" "}
      <time
        className={now ? "opacity-100 transition-opacity duration-500" : "opacity-0"}
        suppressHydrationWarning
      >
        {now ?? "00:00"}
      </time>
    </span>
  )
}
