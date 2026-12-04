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
    <Link href={href} target="_blank" rel="noopener noreferrer" className="block">
      <div className="flex items-center gap-4 p-4 rounded-lg border shadow-sm hover:shadow-md hover:bg-muted/50 transition-all duration-300 cursor-pointer">
        <div className="w-10 h-10 shrink-0 ios-app-icon overflow-hidden">
          <Image src={image} alt={title} width={40} height={40} className="w-full h-full object-cover" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="font-medium">{title}</h3>
            <ArrowUpRight className="w-3 h-3 text-muted-foreground inline" />
          </div>
          <p className="text-muted-foreground">{description}</p>
        </div>
        <span className="text-xs bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 px-2 py-1 rounded">
          {price}
        </span>
      </div>
    </Link>
  )
}
