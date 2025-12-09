# Neon Auth (Stack Auth) Integration Summary

This document summarizes the changes made to integrate Neon Auth (Stack Auth) into the Gatsby app, ensuring that all strategies are scoped to authenticated users.

## Prisma Schema Changes

### User Model Updates
- **Added `authUserId` field**: Unique field that stores the Stack/Neon Auth user ID
- **Added `name` field**: Optional name from auth provider
- **Location**: `prisma/schema.prisma`

```prisma
model User {
  id            String        @id @default(uuid())
  authUserId    String?       @unique @map("auth_user_id")
  email         String        @unique
  name          String?
  // ... other fields
}
```

### Migration
- **File**: `prisma/migrations/add_auth_user_id/migration.sql`
- **Changes**: Adds `auth_user_id` column (unique) and `name` column to `users` table
- **To apply**: Run `npx prisma migrate dev` (when DATABASE_URL is available)

## Authentication Helpers

### New File: `lib/auth.ts`
Created authentication helper functions:

1. **`getCurrentUser()`**: 
   - Gets the current authenticated user from Stack Auth
   - Upserts a Prisma User row linked to the auth user
   - Returns `null` if not authenticated
   - Syncs email and name from Stack Auth

2. **`requireCurrentUser()`**: 
   - Requires authentication (throws error if not authenticated)
   - Used in API routes that require auth
   - Returns the current user or throws "Not authenticated"

## API Route Updates

All user-facing API routes now require authentication and filter by the current user:

### Strategy Routes
- **`app/api/strategies/route.ts`**:
  - `POST`: Creates strategy with `userId` from authenticated user (removed `userId` from request body)
  - `GET`: Returns only strategies for the current authenticated user

- **`app/api/strategies/[strategyId]/route.ts`**:
  - `GET`: Only returns strategy if owned by current user
  - `PATCH`: Only updates strategy if owned by current user

- **`app/api/strategies/[strategyId]/assets/route.ts`**:
  - `GET`: Verifies strategy ownership before returning assets

- **`app/api/strategies/[strategyId]/recommendations/route.ts`**:
  - `GET`: Verifies strategy ownership before returning recommendations

### Recommendation Routes
- **`app/api/recommendations/pending/route.ts`**:
  - `GET`: Returns only pending recommendations for current user's strategies

- **`app/api/recommendations/[id]/apply/route.ts`**:
  - `POST`: Verifies strategy ownership before applying recommendation

- **`app/api/recommendations/[id]/dismiss/route.ts`**:
  - `POST`: Verifies strategy ownership before dismissing recommendation

### Other Routes
- **`app/api/me/route.ts`**:
  - `GET`: Returns current authenticated user (no longer uses demo user)
  - `PATCH`: Updates current authenticated user

- **`app/api/portfolio/performance/route.ts`**:
  - `GET`: Returns portfolio performance for current authenticated user (no longer uses demo user)

## Client-Side Updates

### API Client (`lib/api.ts`)
- **Updated `fetchAPI` function**: 
  - Handles 401 Unauthorized responses by redirecting to `/login`
  - Provides better error handling for authentication failures

- **Updated `getStrategies()` function**:
  - Removed `userId` parameter (now uses authenticated user from API)

### Strategy Creation (`app/strategies/create/page.tsx`)
- **Removed `userId` from payload**: 
  - Strategy creation no longer requires `userId` in request body
  - API route automatically uses authenticated user

### Type Updates (`lib/types.ts`)
- **`StrategyQuestionnaire` interface**:
  - Made `userId` optional (will be set by API route from authenticated user)

## Authentication UI

### Login Page (`app/login/page.tsx`)
- **Integrated Stack Auth**: Uses Stack Auth's `<SignIn />` component directly in the branded login page
- **Gatsby Branding Preserved**: Maintains logo, tagline, notification icon, and footer
- **Single Page Experience**: No redirect to separate auth page - all authentication happens on `/login`
- **After Sign-In**: Redirects to `/strategies` after successful authentication
- **OAuth Support**: Apple, Google, and other OAuth providers are handled by Stack Auth's SignIn component

## Stack Auth Setup

### Already Configured
- **Stack Provider**: Already wrapped in `app/layout.tsx` with `StackProvider` and `StackTheme`
- **Stack Handler**: Already exists at `app/handler/[...stack]/page.tsx`
- **Stack Client/Server**: Already configured in `stack/client.tsx` and `stack/server.tsx`

### Environment Variables Required
Ensure these are set in `.env.local`:
- `NEXT_PUBLIC_STACK_PROJECT_ID`
- `NEXT_PUBLIC_STACK_PUBLISHABLE_CLIENT_KEY`
- `STACK_SECRET_SERVER_KEY`

## Learner/Orchestrator Jobs

### Unchanged (Global Scope)
- **`app/api/jobs/learner/run/route.ts`**: Still processes all strategies globally (no user filter)
- **`app/api/jobs/orchestrator/run/route.ts`**: Still processes all strategies globally (no user filter)

These jobs remain global as they are background processes that analyze and improve strategies across all users.

## Security Improvements

1. **Per-User Strategy Isolation**: Users can only see and modify their own strategies
2. **Automatic User Linking**: New users are automatically created in Prisma when they sign in via Stack Auth
3. **401 Redirects**: Client-side API calls automatically redirect to login on authentication failures
4. **Ownership Verification**: All strategy-related operations verify ownership before execution

## Testing Checklist

After implementing, verify:

1. ✅ **Auth Works**:
   - Visit `/login` → Click "Continue" → Sign in via Stack Auth
   - Confirm user appears in `users` table with `authUserId` matching Stack Auth user ID

2. ✅ **Strategy Creation**:
   - Create a strategy while signed in
   - In DB, confirm `strategy.userId` matches the `User.id` for the auth user

3. ✅ **Per-User Isolation**:
   - Create a second auth user in Neon/Stack
   - Sign in as user 2 → Confirm they see no strategies
   - Create strategies as user 2 → Confirm they're separate from user 1's strategies
   - Sign in as user 1 → Confirm user 2's strategies are not visible

4. ✅ **Learner Still Global**:
   - Run orchestrator/learner jobs
   - Confirm they process strategies across all users (no filtering by userId)

## Next Steps

1. **Run Migration**: When `DATABASE_URL` is available, run:
   ```bash
   npx prisma migrate dev
   npx prisma generate
   ```

2. **Test Authentication Flow**:
   - Test sign-in with email/password
   - Test OAuth providers (if configured)
   - Verify redirects work correctly

3. **Optional Enhancements**:
   - Add sign-out functionality
   - Add user profile page
   - Add middleware for protected routes
   - Add loading states during auth checks

