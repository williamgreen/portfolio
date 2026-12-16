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
import { cn } from "@/lib/utils"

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

// Where I am, and what the weather's doing there now
export default async function Place({ className }: { className?: string }) {
  const weather = await getBristolWeather()
  const [Icon, words] = weather ? describe(weather) : [null, ""]
  const temp = weather ? Math.round(weather.temperature) : null
  return (
    <div className={cn("flex items-center gap-2.5 whitespace-nowrap text-sm text-muted-foreground", className)}>
      {Icon && (
        <>
          <span className="flex items-center gap-1.5" title={`${words}, ${temp}°C in Bristol right now`}>
            <Icon aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="tabular-nums">{temp}°</span>
            <span className="sr-only">{words}</span>
          </span>
          <span aria-hidden="true" className="h-3 w-px bg-neutral-200 dark:bg-neutral-800" />
        </>
      )}
      <span>Bristol, UK</span>
    </div>
  )
}
