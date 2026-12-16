"use client"

import type { ArtItem } from "@/components/work/cover-art"
import { Row, Tile } from "@/components/site/row"
import { WORK_GLYPHS } from "@/components/site/glyphs"
import { workHref } from "@/components/home/reel"

// The projects, a line each
export default function WorkList({ items }: { items: ArtItem[] }) {
  return (
    <>
      {items.map((item) => {
        const Glyph = WORK_GLYPHS[item.slug]
        return (
          <Row
            key={item.slug}
            href={workHref(item)}
            title={item.title}
            detail={item.subtitle.replace(/\.$/, "")}
            tile={<Tile>{Glyph ? <Glyph /> : <span className="text-[13px] font-medium">{item.title[0]}</span>}</Tile>}
          />
        )
      })}
    </>
  )
}
