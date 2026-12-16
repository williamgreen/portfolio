import { Metadata } from "next"
import PageShell from "@/components/site/page-shell"
import PageTitle from "@/components/site/page-title"
import DownloadRow from "@/components/site/download-row"
import { getIconPacks } from "@/lib/work"

export const metadata: Metadata = {
  title: "Free icons",
}

export default async function DownloadsPage() {
  const packs = await getIconPacks()
  return (
    <PageShell>
      <PageTitle title="Free icons">Alternative app icons, free to download.</PageTitle>
      <div className="reveal -mx-3 mt-8 max-w-[584px] [--i:2]">
        {packs.map(({ body: _body, ...pack }) => (
          <DownloadRow key={pack.slug} pack={pack} />
        ))}
      </div>
    </PageShell>
  )
}
