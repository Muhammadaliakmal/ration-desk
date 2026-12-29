# Plan: Replace Supabase Auth with Clerk

- Spec: `specs.md`

> A plan says HOW. Do not add new rules here. If a rule is missing, add it to the spec first.

## 1. Approach

Keep Supabase as the database and hand sign-in to Clerk. A new migration converts identities from Supabase Auth UUIDs to text Clerk user IDs and rewrites the RLS helpers to read the Clerk ID from the JWT `sub` claim. The server Supabase client passes a Clerk-issued `supabase` JWT through `accessToken`, so RLS sees the signed-in Clerk user; `requireStaff()` then reads the role from `public.staff`. Keep the localStorage preview for the case where the keys are not configured.

## 2. Files

| File | New or changed | What it does |
|---|---|---|
| `lib/clerk/config.ts` | new | Reads Clerk keys; separates server-only secure mode from the browser-safe public-key check |
| `lib/supabase/server.ts` | changed | Creates a Supabase client with the Clerk JWT; `requireStaff()` resolves the staff role by Clerk ID |
| `lib/supabase/client.ts` | changed | Optional browser client that also uses the Clerk JWT |
| `lib/client-data.ts` | changed | Uses the mode supplied by the server layout for all desk screens and reads the staff role with the desk snapshot |
| `proxy.ts` | changed | Clerk proxy: session refresh plus optimistic route protection; no-op in preview mode |
| `app/layout.tsx` | changed | Wraps the app in `ClerkProvider` in secure mode; renders per request so runtime keys take effect |
| `app/login/page.tsx`, `clerk-login.tsx`, `preview-login.tsx`, `login-card.tsx` | changed/new | Clerk sign-in when configured; local-preview notice otherwise |
| `app/auth/callback/route.ts` | changed | Checks staff membership after Clerk sign-in and redirects to the desk or login |
| `app/auth/signout/route.ts` | changed | Harmless fallback; sign-out is handled by `SignOutButton` in the shell |
| `components/desk-shell.tsx` | changed | Clerk sign-out button and secure/preview workspace label |
| `supabase/migrations/0002_clerk_auth.sql` | new | Converts UUID identities to Clerk IDs and recreates role helpers, functions and RLS policies |
| `supabase/tests/access_checks.sql` | changed | Runs PA1-PA6 and integrity checks with fictional Clerk IDs |
| `tests/06-migration.test.ts` | changed | Applies both migrations in PGlite and checks the Clerk identity rules |
| `tests/06-clerk-auth.test.ts` | new | Tests Clerk config, the `supabase` token template and server authorization |
| `.env.example`, `README.md`, `specs.md`, `tasks.md` | changed | Key placeholders, owner setup steps and recorded decisions |
| `package.json`, `package-lock.json` | changed | Adds `@clerk/nextjs` |

## 3. Data

Staff rows are keyed by Clerk user ID (text), not a Supabase Auth UUID. Audit columns store the same ID.

```
public.staff:        { id: "user_2abc123", role: "volunteer" }
public.families:     { cnic: "42101-1234567-1", created_by: "user_2abc123" }
public.distributions:{ cnic: "42101-1234567-1", slip: "RD-000001", created_by: "user_2abc123" }
Clerk "supabase" JWT:{ sub: "user_2abc123", role: "authenticated", aud: "authenticated" }
```

## 4. Functions

| Function | Input | Output | Rules |
|---|---|---|---|
| `public.clerk_user_id()` | JWT `sub` claim | Clerk ID or null | Replaces the UUID-typed `auth.uid()` |
| `public.current_role()` | JWT `sub` claim | staff role or null | PA1-PA4, PA6 |
| `public.is_staff()` | JWT `sub` claim | boolean | PA1, PA2 |
| `public.staff_role_guard()` | staff row update | raises or allows | PA4, PA5; null identity is the owner bootstrap |
| `createClient()` | Clerk session and its Supabase token | Supabase client with Clerk JWT | Server-only; no service-role key in the browser |
| `requireStaff()` | Clerk session + staff row | `{ userId, email, role }` or `AccessError` | PA1-PA4 |
| `isSecureMode()` / `isClerkClientConfigured()` | environment keys | boolean | The server checks both keys and Supabase, then shares only the mode flag with the desk UI |

## 5. Screens

`/login` offers "Continue with Google" through Clerk when secure mode is configured, and otherwise explains that the app is in local preview mode. `/auth/callback` verifies staff membership and sends the user to `/families` or back to `/login`. The desk shell shows a Clerk sign-out button in secure mode. All four feature screens keep the same navigation and behavior; only the data source changes.

## 6. Test plan

| Test name | Checks criterion | Test file |
|---|---|---|
| applies cleanly and enables RLS on every desk table | PA1-PA6 | `tests/06-migration.test.ts` |
| keys staff rows by Clerk ID and resolves roles from the JWT subject | PA3 | `tests/06-migration.test.ts` |
| runs the documented access-policy checks cleanly | PA1-PA6, R7, R15, R18-R21 | `tests/06-migration.test.ts` |
| PA4/PA5 blocks self-promotion; PA6 allows an audited supervisor decision | PA4, PA5, PA6 | `tests/06-migration.test.ts` |
| needs both keys and rejects placeholders | configuration | `tests/06-clerk-auth.test.ts` |
| PA1: refuses an unauthenticated request with 401 | PA1 | `tests/06-clerk-auth.test.ts` |
| PA2: refuses a signed-in user with no staff row with 403 | PA2 | `tests/06-clerk-auth.test.ts` |
| PA3: returns the role from the staff table for a Clerk user ID | PA3 | `tests/06-clerk-auth.test.ts` |
| passes the Clerk `supabase` JWT to the Supabase client | third-party auth | `tests/06-clerk-auth.test.ts` |
| rebuilds a valid desk snapshot / atomic operations / report | R15, R19-R26 | `tests/06-desk-data.test.ts` |

## 7. Risks

- The Clerk `supabase` JWT template must include `aud`, `role` and `sub`; otherwise Supabase will reject the token and RLS will show zero rows. The access-policy checks catch this on a live project.
- Supabase third-party auth must be configured with Clerk's Frontend API domain. Without it, the JWT is not trusted.
- `NEXT_PUBLIC_` values are inlined at build time, so keys must be present when the app is built and not only when it starts.
- Migration `0002` must be applied to the hosted project; `0001` alone still uses UUID identities.
- Staff rows must use real Clerk user IDs, and the first owner must be bootstrapped in the SQL editor. Live sign-in checks remain an owner action.
- Preview mode must keep working without keys; a partial configuration (only one provider's keys) is treated as preview.
