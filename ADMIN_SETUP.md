# Admin Setup Guide — Nepal Legal Adviser
> Complete these 4 steps in order. Each step takes under 2 minutes.

---

## Step 1 — Set your Admin role in Clerk
> Do this ONCE for your own account.

1. Open https://dashboard.clerk.com
2. Select your app → click **Users** in the left sidebar
3. Click on **your user account**
4. Scroll down to **"Public metadata"**
5. Click **Edit** and paste this exactly:
   ```json
   { "role": "admin" }
   ```
6. Click **Save**

✅ Done — your Clerk account now has the admin role.

---

## Step 2 — Hide the Admin button from normal users
> Edit the home screen so only admins see the button.

File: `app/(tabs)/index.tsx`

Find this line (around line 50):
```ts
const { colors } = useTheme();
```

Add below it:
```ts
const isAdmin = user?.publicMetadata?.role === 'admin';
```

Then find the Admin Dashboard button block:
```tsx
<TouchableOpacity
  style={[styles.dashboardBtn, styles.dashboardBtnAdmin]}
  onPress={() => router.push('/(admin)')}
  ...
>
```

Wrap it with:
```tsx
{isAdmin && (
  <TouchableOpacity
    style={[styles.dashboardBtn, styles.dashboardBtnAdmin]}
    onPress={() => router.push('/(admin)')}
    ...
  >
    ...
  </TouchableOpacity>
)}
```

✅ Done — the Admin button is now invisible to regular users.

---

## Step 3 — Protect the Admin page with a role check
> Replace the PIN gate with a real role check.

File: `app/(admin)/index.tsx`

At the top, add this import if not already there:
```ts
import { useUser } from '@clerk/clerk-expo';
```

Inside `AdminDashboard()`, remove the PIN state lines:
```ts
// DELETE these:
const [authed, setAuthed] = useState(false);
const [pin, setPin]       = useState('');
const ADMIN_PIN           = '1234';
```

Replace them with:
```ts
const { user } = useUser();
const isAdmin = user?.publicMetadata?.role === 'admin';
```

Then replace the PIN gate block:
```ts
// DELETE the entire:  if (!authed) { return (...) }

// REPLACE with:
if (!isAdmin) {
  return (
    <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <MaterialCommunityIcons name="shield-off" size={52} color="#EF4444" />
      <Text style={{ fontSize: 18, fontWeight: '700', marginTop: 16, color: '#EF4444' }}>
        Access Denied
      </Text>
      <Text style={{ color: '#64748B', marginTop: 8, textAlign: 'center', paddingHorizontal: 32 }}>
        You do not have admin privileges.
      </Text>
      <TouchableOpacity
        onPress={() => router.replace('/(tabs)')}
        style={{ marginTop: 24, backgroundColor: '#1E3A8A', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 }}
      >
        <Text style={{ color: '#fff', fontWeight: '700' }}>Go Home</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}
```

Also remove the `if (authed)` check in the useEffect:
```ts
// Change:
useEffect(() => {
  if (authed) fetchApplications();
}, [authed, fetchApplications]);

// To:
useEffect(() => {
  if (isAdmin) fetchApplications();
}, [isAdmin, fetchApplications]);
```

✅ Done — even if someone navigates directly to `/(admin)`, they get a hard block.

---

## Step 4 — Lock Supabase with RLS (database-level protection)
> Run this in your Supabase SQL Editor.

1. Open https://supabase.com → your project → **SQL Editor** → **New Query**
2. Paste and run:

```sql
-- Drop the overly permissive update policy
drop policy if exists "allow_update_status" on public.lawyer_applications;
drop policy if exists "allow_read_own_application" on public.lawyer_applications;

-- Only allow users to read their OWN application
create policy "read_own_application"
  on public.lawyer_applications
  for select
  to authenticated
  using (clerk_user_id = (auth.jwt()->>'sub'));

-- Only the service_role (server-side admin) can update status
-- The service_role key bypasses RLS automatically — no extra policy needed.
-- This means approve/decline actions in the app MUST use the service_role key,
-- not the anon key.
```

3. In your `.env` file, confirm `SUPABASE_SERVICE_ROLE_KEY` is set (it already is).
4. In `app/(admin)/index.tsx`, make sure approve/decline calls use the service-role client:

```ts
import { createClient } from '@supabase/supabase-js';

const adminSupabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!   // server-side only
);

// Use adminSupabase.from('lawyer_applications').update(...)
// instead of supabase.from(...).update(...)  for approve/decline actions
```

✅ Done — the database now rejects any update that doesn't come from the service role.

---

## Summary

| Step | What it does | Where |
|------|-------------|-------|
| 1 | Tags your Clerk account as `admin` | Clerk Dashboard |
| 2 | Hides admin button from normal users | `app/(tabs)/index.tsx` |
| 3 | Blocks direct URL access without admin role | `app/(admin)/index.tsx` |
| 4 | Locks the database — UI bypass = DB rejects | Supabase SQL Editor |

After all 4 steps:
- ✅ No PIN anywhere
- ✅ Admin button invisible to regular users
- ✅ Direct URL access hard-blocked for non-admins
- ✅ Database rejects unauthorised updates even if someone bypasses the UI
