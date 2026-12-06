import type { Metadata } from "next"
import HomeShell from "@/components/home-shell"
import LabSwitcher from "@/components/lab/lab-switcher"
import WorkDeck from "@/components/work/work-deck"
import { getDeckItems } from "@/lib/work"

export const metadata: Metadata = {
  title: "Lab · Fan",
  robots: { index: false },
}

export default async function Page() {
  const items = (await getDeckItems()).map(({ body: _body, ...item }) => item)
  return <HomeShell above={<LabSwitcher current="fan" />} work={<WorkDeck items={items} />} />
}
