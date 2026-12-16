import type { WorkItem } from "@/lib/work"
import { PACK_GLYPHS } from "./glyphs"
import { Row, Tile } from "./row"

// A free icon pack: the app's mark, in a tile like the rest, and where to
// get it
export default function DownloadRow({ pack }: { pack: Omit<WorkItem, "body"> }) {
  const Glyph = PACK_GLYPHS[pack.slug]
  return (
    <Row
      href={pack.externalLink ?? "/downloads"}
      // The section's title already says they're icons
      title={pack.appName ?? pack.title}
      detail={pack.subtitle.replace(/\.$/, "")}
      tile={<Tile>{Glyph ? <Glyph /> : <span className="text-[13px] font-medium">{(pack.appName ?? pack.title)[0]}</span>}</Tile>}
    />
  )
}
