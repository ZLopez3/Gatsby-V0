# Auth User Sync Fix

## Problem
Authenticated users from Stack Auth were not appearing in the Prisma database.

## Solution
Added automatic user sync that triggers immediately after sign-in.

### Changes Made

1. **Updated `app/login/page.tsx`**:
   - Added automatic call to `/api/me` when a user signs in
   - This triggers `getCurrentUser()` which syncs the Stack Auth user to Prisma
   - User is synced before redirecting to `/strategies`

2. **Enhanced `lib/auth.ts`**:
   - Added detailed logging to track user sync process
   - Logs Stack Auth user info and Prisma sync results
   - Better error handling and debugging

3. **Created `app/api/auth/sync-user/route.ts`**:
   - Dedicated endpoint for explicitly syncing users
   - Can be called manually if needed
   - Supports both GET and POST requests

## How It Works

1. User signs in via Stack Auth on `/login` page
2. `useUser()` hook detects authenticated user
3. `useEffect` automatically calls `/api/me`
4. `/api/me` calls `requireCurrentUser()` → `getCurrentUser()`
5. `getCurrentUser()`:
   - Gets user from Stack Auth via `stackServerApp.getUser()`
   - Upserts user to Prisma database with `authUserId` link
   - Returns the synced user
6. User is redirected to `/strategies`

## Verification Steps

### 1. Check Environment Variables
Ensure these are set in `.env.local`:
```bash
NEXT_PUBLIC_STACK_PROJECT_ID=9f331d98-b38d-43cc-ad60-6bf3ef33494b
NEXT_PUBLIC_STACK_PUBLISHABLE_CLIENT_KEY=<your-key>
STACK_SECRET_SERVER_KEY=<your-secret-key>
```

### 2. Verify Database Schema
The `users` table should have:
- `auth_user_id` column (TEXT, unique)
- `name` column (TEXT, nullable)

If missing, run:
```bash
node scripts/run-auth-user-id-migration.js
```

### 3. Test User Sync
1. Sign in via `/login` page
2. Check browser console for logs:
   - `[Login] User synced to database`
   - `[auth] Stack Auth user found: {...}`
   - `[auth] User synced to database: {...}`
3. Check server logs for any errors
4. Query database:
   ```sql
   SELECT id, email, auth_user_id, name FROM users;
   ```
   You should see the authenticated user with `auth_user_id` populated.

### 4. Manual Sync (if needed)
If a user exists in Stack Auth but not in your database, you can manually trigger sync:
```bash
# After signing in, call:
curl http://localhost:3000/api/auth/sync-user
```

## Troubleshooting

### Users Still Not Appearing

1. **Check Stack Auth Configuration**:
   - Verify project ID matches: `9f331d98-b38d-43cc-ad60-6bf3ef33494b`
   - Ensure environment variables are loaded (restart dev server if changed)
   - Check Stack Auth dashboard to confirm users exist

2. **Check Server Logs**:
   - Look for `[auth]` prefixed logs
   - Check for any Prisma errors
   - Verify `stackServerApp.getUser()` is returning a user

3. **Verify Database Connection**:
   - Ensure `DATABASE_URL` is set correctly
   - Test connection: `npx prisma db execute --stdin <<< "SELECT 1;"`

4. **Check Prisma Client**:
   - Regenerate if schema changed: `npx prisma generate`
   - Verify `authUserId` field exists in generated types

### Common Issues

**Error: "column auth_user_id does not exist"**
- Run migration: `node scripts/run-auth-user-id-migration.js`

**Error: "Not authenticated"**
- User session may have expired
- Check Stack Auth cookies in browser
- Try signing in again

**Users sync but strategies don't appear**
- Strategies are filtered by `userId`
- Verify `strategy.user_id` matches `user.id` (not `auth_user_id`)

## Stack Auth Project Info

- **Project ID**: `9f331d98-b38d-43cc-ad60-6bf3ef33494b`
- **JWKS URL**: `https://api.stack-auth.com/api/v1/projects/9f331d98-b38d-43cc-ad60-6bf3ef33494b/.well-known/jwks.json`

The Stack Auth client automatically uses these from environment variables, so you don't need to configure them manually in code.


