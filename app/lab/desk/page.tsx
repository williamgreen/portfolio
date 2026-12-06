import type { Metadata } from "next"
import HomeShell from "@/components/home-shell"
import LabSwitcher from "@/components/lab/lab-switcher"
import DeskConcept from "@/components/lab/desk"
import { getDeckItems } from "@/lib/work"

export const metadata: Metadata = {
  title: "Lab · Desk",
  robots: { index: false },
}

export default async function Page() {
  const items = (await getDeckItems()).map(({ body: _body, ...item }) => item)
  return <HomeShell above={<LabSwitcher current="desk" />} work={<DeskConcept items={items} />} />
}
