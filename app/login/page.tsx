"use client"

import Image from "next/image"
import { SignIn } from "@stackframe/stack"
import { useRouter } from "next/navigation"
import { useEffect, useRef } from "react"
import { useUser } from "@stackframe/stack"

export default function LoginPage() {
  const router = useRouter()
  const user = useUser()
  const syncAttemptedRef = useRef(false)
  const hasRedirectedRef = useRef(false)

  // Sync user to database and redirect after sign-in
  useEffect(() => {
    if (user && !syncAttemptedRef.current) {
      syncAttemptedRef.current = true
      
      // Call /api/me to trigger user sync to Prisma database
      // This ensures the user is created/updated in the database immediately after sign-in
      fetch("/api/me")
        .then(async (res) => {
          if (res.ok) {
            console.log("[Login] User synced to database successfully")
            if (!hasRedirectedRef.current) {
              hasRedirectedRef.current = true
              // Redirect only after successful sync
              router.push("/home")
            }
          } else {
            const errorData = await res.json().catch(() => ({}))
            console.error("[Login] Failed to sync user to database:", res.status, errorData)
            
            // If it's a 401, the user might not be fully authenticated yet - retry after a short delay
            if (res.status === 401) {
              console.log("[Login] User not fully authenticated yet, will retry...")
              syncAttemptedRef.current = false
              setTimeout(() => {
                if (user && !hasRedirectedRef.current) {
                  syncAttemptedRef.current = false
                }
              }, 1000)
              return
            }
            
            // For other errors, log but don't show alert - let user try again
            console.warn("[Login] Sync failed but user is authenticated, redirecting anyway")
            if (!hasRedirectedRef.current) {
              hasRedirectedRef.current = true
              router.push("/home")
            }
          }
        })
        .catch((err) => {
          console.error("[Login] Error syncing user:", err)
          // Network errors - still redirect since user is authenticated
          // The sync will happen on the next page load
          if (!hasRedirectedRef.current) {
            hasRedirectedRef.current = true
            router.push("/home")
          }
        })
    }
    
    // Reset refs if user becomes null (logged out)
    if (!user) {
      syncAttemptedRef.current = false
      hasRedirectedRef.current = false
    }
  }, [user, router])

  return (
    <div className="min-h-screen bg-background flex flex-col max-w-md mx-auto">
      {/* Gatsby Branding */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-0">
        <div className="mb-6 flex flex-col items-center">
          <Image src="/splash-icon.png" alt="Gatsby" width={280} height={280}  priority />
          <div className="w-12 h-0.5 bg-gradient-to-r from-purple-500 to-cyan-400" />
        </div>
      </div>

      {/* Stack Auth SignIn Component */}
      <div className="px-6 pb-6 gatsby-signin-wrapper">
        <SignIn 
          fullPage={false}
        />
      </div>

      {/* Footer */}
      <div className="px-6 pb-6">
        <p className="text-center text-cyan-400 text-sm">Need intelligent solutions for your business?</p>
        <p className="text-center text-muted-foreground text-xs mt-2">
          By proceeding, you acknowledge and agree to
          <br />
          {"Gatsby's "}
          <span className="text-cyan-400">Terms of Service.</span>
        </p>
      </div>
    </div>
  )
}
