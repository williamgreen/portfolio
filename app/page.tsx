import HomeShell from "@/components/home-shell";
import WorkDeck from "@/components/work/work-deck";
import { getDeckItems } from "@/lib/work";

export default async function HomePage() {
  const items = await getDeckItems();
  return <HomeShell work={<WorkDeck items={items.map(({ body: _body, ...item }) => item)} />} />;
}
