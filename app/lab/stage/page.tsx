import type { Metadata } from "next"
import HomeShell from "@/components/home-shell"
import LabSwitcher from "@/components/lab/lab-switcher"
import StageConcept from "@/components/lab/stage"
import { getDeckItems } from "@/lib/work"

export const metadata: Metadata = {
  title: "Lab · Stage",
  robots: { index: false },
}

export default async function Page() {
  const items = (await getDeckItems()).map(({ body: _body, ...item }) => item)
  return <HomeShell above={<LabSwitcher current="stage" />} work={<StageConcept items={items} />} />
}
