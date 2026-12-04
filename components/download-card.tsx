import Image from "next/image"
import Link from "next/link"
import { ArrowUpRight } from "lucide-react"

interface DownloadCardProps {
  href: string
  image: string
  title: string
  description: string
  price?: string
}

export default function DownloadCard({ href, image, title, description, price = "Free" }: DownloadCardProps) {
  return (
    <Link href={href} target="_blank" rel="noopener noreferrer" className="group block">
      <div className="flex items-center gap-4 p-4 rounded-2xl bg-white border border-border shadow-sm hover:shadow-md transition-all duration-300">
        <div className="size-10 shrink-0 ios-app-icon overflow-hidden">
          <Image src={image} alt={title} width={40} height={40} className="w-full h-full object-cover" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <h3 className="font-medium">{title}</h3>
            <ArrowUpRight className="size-3.5 text-muted-foreground transition-colors group-hover:text-foreground" />
          </div>
          <p className="text-muted-foreground">{description}</p>
        </div>
        <span className="text-sm text-muted-foreground">{price}</span>
      </div>
    </Link>
  )
}
