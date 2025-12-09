"use client"

import type React from "react"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { GatsbyLogo } from "./gatsby-logo"
import { Bell, TrendingUp, Compass, Sparkles, Wallet, User } from "lucide-react"

const navItems = [
  { href: "/home", icon: TrendingUp, label: "Home" },
  { href: "/explore", icon: Compass, label: "Explore" },
  { href: "/strategies", icon: Sparkles, label: "Strategies" },
  { href: "/assets", icon: Wallet, label: "Wallet" },
  { href: "/profile", icon: User, label: "Profile" },
]

export function MobileShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()

  return (
    <div className="min-h-screen bg-background flex flex-col max-w-md mx-auto">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 sticky top-0 bg-background/95 backdrop-blur-sm z-50">
        <GatsbyLogo />
        <button className="relative p-2 rounded-full hover:bg-secondary transition-colors">
          <Bell className="w-5 h-5 text-foreground" />
          <span className="absolute top-1 right-1 w-2 h-2 bg-primary rounded-full" />
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 pb-24 overflow-y-auto">{children}</main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-background border-t border-border">
        <div className="flex items-center justify-around py-2">
          {navItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/")
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center gap-1 px-4 py-2 rounded-lg transition-colors ${
                  isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <item.icon className={`w-5 h-5 ${isActive ? "stroke-[2.5]" : ""}`} />
                <span className="text-xs font-medium">{item.label}</span>
              </Link>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
