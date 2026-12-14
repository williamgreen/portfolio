// The weather in Bristol now, from Open-Meteo (no key needed), fetched at
// most every 15 minutes
export interface Weather {
  temperature: number
  code: number
  isDay: boolean
}

const URL =
  "https://api.open-meteo.com/v1/forecast?latitude=51.4545&longitude=-2.5879&current=temperature_2m,weather_code,is_day&timezone=Europe%2FLondon"

export async function getBristolWeather(): Promise<Weather | null> {
  try {
    const res = await fetch(URL, { next: { revalidate: 900 } })
    if (!res.ok) return null
    const data: { current?: { temperature_2m?: number; weather_code?: number; is_day?: number } } = await res.json()
    const c = data.current
    if (typeof c?.temperature_2m !== "number" || typeof c.weather_code !== "number") return null
    return { temperature: c.temperature_2m, code: c.weather_code, isDay: c.is_day === 1 }
  } catch {
    return null
  }
}
