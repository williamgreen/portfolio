// A page's title and a line about it, as quiet as the header's
export default function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="reveal mt-16 [--i:1]">
      <h1 className="font-medium text-foreground">{title}</h1>
      {children && <div className="text-muted-foreground">{children}</div>}
    </div>
  )
}
