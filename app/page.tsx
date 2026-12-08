import HomeShell from "@/components/home-shell";
import AppIcons from "@/components/work/app-icons";
import Board from "@/components/work/board/board";
import { getBoardItems, getIconPacks } from "@/lib/work";

export default async function HomePage() {
  const [items, packs] = await Promise.all([getBoardItems(), getIconPacks()]);
  return (
    <HomeShell
      work={
        <>
          {/* The work, laid around on a board; then the free icon packs */}
          <Board items={items.map(({ body: _body, ...item }) => item)} />
          <AppIcons packs={packs} />
        </>
      }
    />
  );
}
