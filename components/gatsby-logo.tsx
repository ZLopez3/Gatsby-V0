import Image from "next/image"

export function GatsbyLogo({
  className = "",
  size = "default",
}: { className?: string; size?: "small" | "default" | "large" }) {
  const sizes = {
    small: { width: 80, height: 24 },
    default: { width: 120, height: 36 },
    large: { width: 160, height: 48 },
  }

  const { width, height } = sizes[size]

  return (
    <div className={className}>
      <Image src="/logo-horz.png" alt="Gatsby" width={width} height={height} className="h-auto" priority />
    </div>
  )
}

export function GatsbyIcon({ className = "", size = 32 }: { className?: string; size?: number }) {
  return <Image src="/adaptive-icon.png" alt="Gatsby" width={size} height={size} className={className} priority />
}
