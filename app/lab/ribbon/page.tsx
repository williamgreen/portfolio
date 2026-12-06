import type { Metadata } from "next"
import HomeShell from "@/components/home-shell"
import LabSwitcher from "@/components/lab/lab-switcher"
import RibbonConcept from "@/components/lab/ribbon"
import { getDeckItems } from "@/lib/work"

export const metadata: Metadata = {
  title: "Lab · Ribbon",
  robots: { index: false },
}

export default async function Page() {
  const items = (await getDeckItems()).map(({ body: _body, ...item }) => item)
  return <HomeShell above={<LabSwitcher current="ribbon" />} work={<RibbonConcept items={items} />} />
}
