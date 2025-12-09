import type React from "react"
import { StackProvider, StackTheme } from "@stackframe/stack";
import { stackClientApp } from "../stack/client";
import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import "./globals.css"
import { Toaster } from "@/components/ui/toaster"

const _geist = Geist({ subsets: ["latin"] })
const _geistMono = Geist_Mono({ subsets: ["latin"] })

// Updated metadata for Gatsby app
export const metadata: Metadata = {
  title: "Gatsby - Invest with Intelligence",
  description: "AI-driven trading strategies. Grow with confidence.",
  generator: "v0.app",
  icons: {
    icon: "/favicon.png",
    apple: "/icon.png",
  },
}

export const viewport: Viewport = {
  themeColor: "#0f0f0f",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans antialiased"><StackProvider app={stackClientApp}><StackTheme>
        {children}
        <Toaster />
      </StackTheme></StackProvider></body>
    </html>
  )
}
