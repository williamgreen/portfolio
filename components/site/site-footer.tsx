import Link from "next/link"
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
  type LucideIcon,
} from "lucide-react"
import { getBristolWeather, type Weather } from "@/lib/weather"

// The green dot: the avatar I use elsewhere, and the favicon. Pointed at,
// it flashes through other colours as bright as its green (see .dot-flash).
export function Dot({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`dot-flash inline-block shrink-0 rounded-full bg-[#C0FE13] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)] ${className}`}
    />
  )
}

// A WMO weather code, as an icon and a word or two
function describe({ code, isDay }: Weather): [LucideIcon, string] {
  if (code === 0) return [isDay ? Sun : Moon, "Clear"]
  if (code <= 2) return [isDay ? CloudSun : CloudMoon, "Partly cloudy"]
  if (code === 3) return [Cloud, "Overcast"]
  if (code <= 48) return [CloudFog, "Foggy"]
  if (code <= 57) return [CloudDrizzle, "Drizzle"]
  if (code <= 67 || (code >= 80 && code <= 82)) return [CloudRain, "Rain"]
  if (code <= 77 || code === 85 || code === 86) return [CloudSnow, "Snow"]
  return [CloudLightning, "Thunderstorms"]
}

function Conditions({ weather }: { weather: Weather }) {
  const [Icon, words] = describe(weather)
  const temp = Math.round(weather.temperature)
  return (
    <span className="flex items-center gap-1.5" title={`${words}, ${temp}°C in Bristol right now`}>
      <Icon aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
      <span className="tabular-nums">{temp}°</span>
      <span className="sr-only">{words}</span>
    </span>
  )
}

export default async function SiteFooter() {
  const weather = await getBristolWeather()
  return (
    <footer className="reveal mt-24 flex items-center justify-between gap-4 whitespace-nowrap text-[13px] text-muted-foreground">
      <div className="flex items-center gap-2.5">
        <Dot className="h-4 w-4" />
        <span>
          <span className="max-[400px]:hidden">Will Green </span>© {new Date().getFullYear()}
          <span className="px-1.5">·</span>
          <Link href="/about" className="link-quiet">
            Colophon
          </Link>
        </span>
      </div>
      <div className="flex items-center gap-2.5">
        {weather && <Conditions weather={weather} />}
        {weather && <span aria-hidden="true" className="h-3 w-px bg-neutral-200 dark:bg-neutral-800" />}
        <span>
          Bristol<span className="max-sm:hidden">, UK</span>
        </span>
      </div>
    </footer>
  )
}
