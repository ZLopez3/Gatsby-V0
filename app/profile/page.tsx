"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { MobileShell } from "@/components/mobile-shell"
import { Switch } from "@/components/ui/switch"
import { ChevronRight, Pencil, Loader2, LogOut } from "lucide-react"
import { getCurrentUser, updateCurrentUser } from "@/lib/api"
import type { User } from "@/lib/types"
import { useToast } from "@/hooks/use-toast"
import { stackClientApp } from "@/stack/client"

export default function ProfilePage() {
  const { toast } = useToast()
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dailyNews, setDailyNews] = useState(true)
  const [priceMovement, setPriceMovement] = useState(true)
  const [isEditingEmail, setIsEditingEmail] = useState(false)
  const [editedEmail, setEditedEmail] = useState("")
  const [isEditingName, setIsEditingName] = useState(false)
  const [editedName, setEditedName] = useState("")
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  useEffect(() => {
    async function fetchUser() {
      try {
        setIsLoading(true)
        console.log("[Profile] Fetching current user...")
        const data = await getCurrentUser()
        console.log("[Profile] User loaded:", data)
        setUser(data)
        setEditedEmail(data.email)
        setEditedName(data.name || "")
        setError(null)
      } catch (err) {
        console.error("[Profile] Error fetching user:", err)
        setError(err instanceof Error ? err.message : "Failed to load user")
      } finally {
        setIsLoading(false)
      }
    }
    fetchUser()
  }, [])

  const handleEmailUpdate = async () => {
    if (!user || !editedEmail.trim()) return

    try {
      console.log("[Profile] Updating email to:", editedEmail)
      const updated = await updateCurrentUser({ email: editedEmail })
      console.log("[Profile] User updated:", updated)
      setUser(updated)
      setIsEditingEmail(false)
      toast({
        title: "Email updated",
        description: "Your email has been updated successfully.",
      })
    } catch (err) {
      console.error("[Profile] Error updating email:", err)
      toast({
        variant: "destructive",
        title: "Failed to update email",
        description: err instanceof Error ? err.message : "An error occurred",
      })
    }
  }

  const handleNameUpdate = async () => {
    if (!user) return

    try {
      console.log("[Profile] Updating name to:", editedName)
      const updated = await updateCurrentUser({ name: editedName.trim() || null })
      console.log("[Profile] User updated:", updated)
      setUser(updated)
      setIsEditingName(false)
      toast({
        title: "Name updated",
        description: "Your name has been updated successfully.",
      })
    } catch (err) {
      console.error("[Profile] Error updating name:", err)
      toast({
        variant: "destructive",
        title: "Failed to update name",
        description: err instanceof Error ? err.message : "An error occurred",
      })
    }
  }

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true)
      console.log("[Profile] Logging out...")
      
      // Sign out using Stack Auth client
      // The signOut method clears the session
      await stackClientApp.signOut({
        redirectUrl: "/login",
      })
      
      // Redirect to login page (signOut may handle redirect, but ensure it happens)
      router.push("/login")
      
      toast({
        title: "Logged out",
        description: "You have been successfully logged out.",
      })
    } catch (err) {
      console.error("[Profile] Error logging out:", err)
      setIsLoggingOut(false)
      
      // Even if signOut fails, try to redirect and clear local state
      router.push("/login")
      
      toast({
        variant: "destructive",
        title: "Failed to log out",
        description: err instanceof Error ? err.message : "An error occurred",
      })
    }
  }

  if (isLoading) {
    return (
      <MobileShell>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      </MobileShell>
    )
  }

  if (error || !user) {
    return (
      <MobileShell>
        <div className="text-center py-12">
          <p className="text-destructive text-sm mb-4">{error || "Failed to load profile"}</p>
        </div>
      </MobileShell>
    )
  }

  const memberSince = user.member_since || new Date(user.created_at).getFullYear() || new Date().getFullYear()

  return (
    <MobileShell>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold text-foreground">Profile</h1>

        {/* User Info */}
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-cyan-400 to-purple-500 overflow-hidden">
            <img src="/placeholder-avatar.png" alt="Profile" className="w-full h-full object-cover" />
          </div>
          <div>
            <p className="text-foreground font-semibold">{user.name || user.email}</p>
            <p className="text-muted-foreground text-sm">Intelligent investor since {memberSince}</p>
          </div>
        </div>

        {/* Account Settings */}
        <div>
          <h2 className="text-lg font-semibold text-primary mb-4">Account Settings</h2>

          <div className="space-y-1">
            <button
              className="w-full flex items-center justify-between py-4 border-b border-border"
              onClick={() => setIsEditingName(!isEditingName)}
            >
              <div>
                <p className="text-foreground text-left">Name</p>
                {isEditingName ? (
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      type="text"
                      value={editedName}
                      onChange={(e) => setEditedName(e.target.value)}
                      placeholder="Enter your name"
                      className="text-sm bg-transparent border border-border rounded px-2 py-1 text-foreground flex-1"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleNameUpdate()
                        } else if (e.key === "Escape") {
                          setIsEditingName(false)
                          setEditedName(user.name || "")
                        }
                      }}
                    />
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleNameUpdate()
                      }}
                      className="text-xs text-primary hover:underline"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">{user.name || "Not set"}</p>
                )}
              </div>
              <Pencil className="w-4 h-4 text-muted-foreground" />
            </button>

            <button
              className="w-full flex items-center justify-between py-4 border-b border-border"
              onClick={() => setIsEditingEmail(!isEditingEmail)}
            >
              <div>
                <p className="text-foreground text-left">Email</p>
                {isEditingEmail ? (
                  <div className="flex items-center gap-2 mt-1">
                    <input
                      type="email"
                      value={editedEmail}
                      onChange={(e) => setEditedEmail(e.target.value)}
                      className="text-sm bg-transparent border border-border rounded px-2 py-1 text-foreground"
                      onClick={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          handleEmailUpdate()
                        } else if (e.key === "Escape") {
                          setIsEditingEmail(false)
                          setEditedEmail(user.email)
                        }
                      }}
                    />
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleEmailUpdate()
                      }}
                      className="text-xs text-primary hover:underline"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <p className="text-muted-foreground text-sm">{user.email}</p>
                )}
              </div>
              <Pencil className="w-4 h-4 text-muted-foreground" />
            </button>

            <button className="w-full flex items-center justify-between py-4 border-b border-border">
              <div>
                <p className="text-foreground text-left">Password</p>
                <p className="text-muted-foreground text-sm">••••••••••</p>
              </div>
              <Pencil className="w-4 h-4 text-muted-foreground" />
            </button>

            <button className="w-full flex items-center justify-between py-4 border-b border-border">
              <div>
                <p className="text-foreground text-left">Wells Fargo Bank</p>
                <p className="text-muted-foreground text-sm">Account Ending ....2635</p>
              </div>
              <Pencil className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* App Settings */}
        <div>
          <h2 className="text-lg font-semibold text-primary mb-4">App Settings</h2>

          <div className="space-y-1">
            <button className="w-full flex items-center justify-between py-4 border-b border-border">
              <span className="text-foreground">Privacy Settings</span>
              <ChevronRight className="w-5 h-5 text-muted-foreground" />
            </button>

            <button className="w-full flex items-center justify-between py-4 border-b border-border">
              <span className="text-foreground">Display Settings</span>
              <ChevronRight className="w-5 h-5 text-muted-foreground" />
            </button>

            <button className="w-full flex items-center justify-between py-4 border-b border-border">
              <span className="text-foreground">Data Usage</span>
              <ChevronRight className="w-5 h-5 text-muted-foreground" />
            </button>
          </div>
        </div>

        {/* Notifications */}
        <div>
          <h2 className="text-lg font-semibold text-primary mb-4">Notifications</h2>

          <div className="space-y-4">
            <div className="flex items-center justify-between py-2">
              <span className="text-foreground">Daily News</span>
              <Switch checked={dailyNews} onCheckedChange={setDailyNews} />
            </div>

            <div className="flex items-center justify-between py-2">
              <span className="text-foreground">Price Movement</span>
              <Switch checked={priceMovement} onCheckedChange={setPriceMovement} />
            </div>
          </div>
        </div>

        {/* Logout Link */}
        <div className="pt-6 pb-4 border-t border-border">
          <button
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="w-full text-center text-muted-foreground hover:text-foreground text-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 py-2 border border-primary rounded-xl"
          >
            {isLoggingOut ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                Logging out...
              </>
            ) : (
              <>
                <LogOut className="w-3 h-3" />
                Log Out
              </>
            )}
          </button>
        </div>
      </div>
    </MobileShell>
  )
}
