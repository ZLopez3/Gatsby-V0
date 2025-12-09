import { prisma } from "@/lib/prisma";
import { stackServerApp } from "@/stack/server";

/**
 * Get the current authenticated user from Stack Auth and sync with Prisma User
 * Returns null if not authenticated
 */
export async function getCurrentUser() {
  try {
    const authUser = await stackServerApp.getUser();
    
    if (!authUser) {
      console.log("[auth] No authenticated user found");
      return null;
    }

    console.log("[auth] Stack Auth user found:", {
      id: authUser.id,
      email: authUser.primaryEmail,
      displayName: authUser.displayName,
    });

    // Upsert Gatsby's own User row linked to this auth user
    const currentYear = new Date().getFullYear();
    const user = await prisma.user.upsert({
      where: { authUserId: authUser.id },
      update: {
        email: authUser.primaryEmail ?? undefined,
        name: authUser.displayName ?? undefined,
      },
      create: {
        authUserId: authUser.id,
        email: authUser.primaryEmail ?? `${authUser.id}@placeholder.local`,
        name: authUser.displayName ?? null,
        memberSince: currentYear, // Set memberSince to current year when user is created
      },
    });

    console.log("[auth] User synced to database:", {
      id: user.id,
      email: user.email,
      authUserId: user.authUserId,
    });

    return user;
  } catch (error) {
    // If getUser throws (e.g., not authenticated), return null
    console.error("[auth] Error getting current user:", error);
    if (error instanceof Error) {
      console.error("[auth] Error details:", error.message, error.stack);
    }
    return null;
  }
}

/**
 * Require the current authenticated user
 * Throws an error if not authenticated (to be caught by API route handlers)
 */
export async function requireCurrentUser() {
  const user = await getCurrentUser();
  
  if (!user) {
    throw new Error("Not authenticated");
  }
  
  return user;
}

