import Image from "next/image"
import { Download } from "lucide-react"
import type { WorkItem } from "@/lib/work"
import { BlueprintIcon } from "./glyphs"
import { Row, Tile } from "./row"

// A free icon pack. Its tile shows the lines every app icon is drawn to, the
// same for each pack, and the pack's own icon comes up through them on hover.
export default function DownloadRow({ pack }: { pack: Omit<WorkItem, "body"> }) {
  return (
    <Row
      href={pack.externalLink ?? "/downloads"}
      title={pack.title}
      detail={pack.subtitle.replace(/\.$/, "")}
      tile={
        <Tile className="bg-white shadow-none dark:bg-neutral-950">
          <BlueprintIcon className="absolute inset-0 h-10 w-10 text-neutral-300 transition-opacity duration-300 group-hover:opacity-0 dark:text-neutral-600" />
          {pack.icon && (
            <Image
              src={pack.icon}
              alt=""
              width={40}
              height={40}
              className="ios-app-icon absolute inset-0 h-10 w-10 scale-75 opacity-0 transition-[opacity,transform] duration-300 ease-out group-hover:scale-100 group-hover:opacity-100"
            />
          )}
        </Tile>
      }
      trailing={
        <span className="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium text-muted-foreground shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)] transition-colors group-hover:bg-foreground group-hover:text-background group-hover:shadow-none">
          Free
          <Download aria-hidden="true" className="h-3 w-3" />
        </span>
      }
      className="[&>svg:last-child]:hidden"
    />
  )
}
