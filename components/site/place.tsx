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
import { Tip } from "./toolbar"

// A WMO weather code, as an icon, a word or two, and how the icon moves
// (see .wx in globals.css)
function describe({ code, isDay }: Weather): [LucideIcon, string, string] {
  if (code === 0) return isDay ? [Sun, "Clear", "wx-sun"] : [Moon, "Clear", "wx-moon"]
  if (code <= 2) return [isDay ? CloudSun : CloudMoon, "Partly cloudy", isDay ? "wx-cloud-sun" : "wx-cloud-moon"]
  if (code === 3) return [Cloud, "Overcast", "wx-cloud"]
  if (code <= 48) return [CloudFog, "Foggy", "wx-fog"]
  if (code <= 57) return [CloudDrizzle, "Drizzle", "wx-drizzle"]
  if (code <= 67 || (code >= 80 && code <= 82)) return [CloudRain, "Rain", "wx-rain"]
  if (code <= 77 || code === 85 || code === 86) return [CloudSnow, "Snow", "wx-snow"]
  return [CloudLightning, "Thunderstorms", "wx-storm"]
}

// What I'd say about it
function remark(temp: number) {
  if (temp < 0) return "Really?"
  if (temp < 12) return "Brrr"
  if (temp >= 25) return "Cor!"
  return "Not bad"
}

// Where I am, and what the weather's doing there now
export default async function Place({ className }: { className?: string }) {
  const weather = await getBristolWeather()
  const [Icon, words, motion] = weather ? describe(weather) : [null, "", ""]
  const temp = weather ? Math.round(weather.temperature) : null
  return (
    <div className={cn("flex items-center gap-2.5 whitespace-nowrap text-sm text-muted-foreground", className)}>
      {Icon && (
        <>
          <span className="group/tip relative flex cursor-default items-center gap-1.5">
            <Icon aria-hidden="true" className={cn("wx h-3.5 w-3.5", motion)} strokeWidth={1.75} />
            <span className="tabular-nums">{temp}°</span>
            <span className="sr-only">{words}</span>
            {temp !== null && <Tip label={remark(temp)} />}
          </span>
          <span aria-hidden="true" className="h-3 w-px bg-neutral-200 dark:bg-neutral-800" />
        </>
      )}
      <span className="group/tip relative cursor-default">
        Bristol, UK
        <Tip label="Bedminster innit" />
      </span>
    </div>
  )
}
