import Image from "next/image"
import { Download } from "lucide-react"
import type { WorkItem } from "@/lib/work"
import { Row } from "./row"

// A free icon pack: its icon, as on a home screen, and a plain "Free" to
// say what the link does
export default function DownloadRow({ pack }: { pack: Omit<WorkItem, "body"> }) {
  return (
    <Row
      href={pack.externalLink ?? "/downloads"}
      title={pack.title}
      detail={pack.subtitle.replace(/\.$/, "")}
      leading={
        pack.icon ? (
          <Image
            src={pack.icon}
            alt=""
            width={40}
            height={40}
            className="ios-app-icon h-10 w-10 shrink-0"
          />
        ) : undefined
      }
      trailing={
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-neutral-100 px-2.5 py-1 text-[12px] font-medium text-foreground transition-colors group-hover:bg-white dark:bg-neutral-900 dark:group-hover:bg-neutral-800">
          Free
          <Download aria-hidden="true" className="h-3 w-3" />
        </span>
      }
    />
  )
}
