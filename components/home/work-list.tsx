"use client"

import type { ArtItem } from "@/components/work/cover-art"
import { Row, Tile } from "@/components/site/row"
import { WORK_GLYPHS } from "@/components/site/glyphs"
import { useHold, workHref } from "@/components/home/reel"

// The projects, a line each. Pointing at one holds the reel on it
export default function WorkList({ items }: { items: ArtItem[] }) {
  const hold = useHold()
  return (
    <div onPointerLeave={() => hold(null)}>
      {items.map((item, i) => {
        const Glyph = WORK_GLYPHS[item.slug]
        return (
          <Row
            key={item.slug}
            href={workHref(item)}
            title={item.title}
            detail={item.subtitle.replace(/\.$/, "")}
            tile={<Tile>{Glyph ? <Glyph /> : <span className="text-[13px] font-medium">{item.title[0]}</span>}</Tile>}
            onPointerEnter={(e) => e.pointerType === "mouse" && hold(i)}
            onFocus={() => hold(i)}
            onBlur={() => hold(null)}
          />
        )
      })}
    </div>
  )
}
