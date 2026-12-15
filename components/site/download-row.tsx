import Image from "next/image"
import type { WorkItem } from "@/lib/work"
import { Row } from "./row"

// A free icon pack: its icon as on a home screen, and where to get it
export default function DownloadRow({ pack }: { pack: Omit<WorkItem, "body"> }) {
  return (
    <Row
      href={pack.externalLink ?? "/downloads"}
      // The section's title already says they're icons
      title={pack.appName ?? pack.title}
      detail={pack.subtitle.replace(/\.$/, "")}
      tile={
        pack.icon ? (
          <Image
            src={pack.icon}
            alt=""
            width={40}
            height={40}
            className="ios-app-icon h-10 w-10 shrink-0 transition-transform duration-200 ease-out motion-safe:group-hover:scale-105"
          />
        ) : undefined
      }
    />
  )
}
