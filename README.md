# Ration Desk

A web app for a welfare desk in Karachi. Volunteers register families, record incoming stock, hand out the correct monthly ration and prepare a report of the month's work.

**Live app:** None. This is a local feature-first preview, not a deployed service.

## What it does

The desk registers a household, calculates its eligibility from income per person, records deliveries of the five ration items, gives one package per calendar month to eligible families, and summarises the month with a CSV download. Data is kept in this browser only while the secure Supabase/auth phase is pending.

## Features

- [x] Families: validated registration, automatic eligibility status and masked CNIC display.
- [x] Stock: five items, whole-number additions and a Small/Large package reference.
- [x] Distribution: eligible families only, one package per `Asia/Karachi` calendar month, atomic stock deductions and sequential slip numbers.
- [x] Monthly report: families served, counts for every area, items used, eligible families not served and CSV export.
- [x] Low-stock warnings appear at or below one Large package (20 kg flour, 10 kg rice, 4 kg sugar, 4 L oil and 4 kg daal).
- [~] Supabase persistence, Clerk sign-in and role-based access: code is in the repository; live setup and verification are pending (see below).
- [ ] Client change cards: not received yet.

## How to run it

```
npm install
npm run dev
```
Then open http://localhost:3000

## How to run the tests

```
npm test
npm run build
```

## Secure mode: Clerk + Supabase (setup pending)

Clerk handles sign-in (Google social connection) and Supabase remains the database. `lib/supabase/server.ts` passes a Clerk `supabase` JWT to Supabase, so PostgREST and RLS see the Clerk user ID through `auth.jwt() ->> 'sub'`. Roles stay in `public.staff`, keyed by Clerk user ID. The repository also contains protected API routes and a Next.js 16 Proxy for session refresh and optimistic route protection.

Migrations: `0001_initial_schema.sql` creates the tables, constraints, RLS policies and atomic `add_stock`, `distribute_ration` and `set_review_status` functions. `0002_clerk_auth.sql` converts identities from Supabase Auth UUIDs to Clerk user IDs and rewrites the role helpers and policies. `0003_staff_reviews.sql` reads the Clerk subject from the JWT, enforces initial family eligibility and records the previous and final review statuses. `0004_atomic_slips.sql` keeps slip numbering and the five stock deductions in the same transaction. All migrations and `supabase/tests/access_checks.sql` are exercised locally by `npm test` against an embedded Postgres engine.

To finish secure mode (all owner actions):

1. Apply pending migrations in order through `0004_atomic_slips.sql` and run `supabase/tests/access_checks.sql`. `0001` was already applied; unauthenticated reads returned zero rows on all desk tables.
2. In Clerk: enable the Google social connection and create a JWT template named **`supabase`** with these claims (Clerk variables in `{{ }}`):

   ```json
   {
     "aud": "authenticated",
     "role": "authenticated",
     "sub": "{{user.id}}",
     "email": "{{user.primary_email_address}}",
     "iat": "{{iat}}",
     "exp": "{{exp}}"
   }
   ```

3. In Supabase Dashboard → Authentication → Third-Party Auth, add Clerk using your Clerk Frontend API URL (for example `https://your-slug.clerk.accounts.dev`). Supabase discovers Clerk's JWKS from that domain and validates the JWT from step 2.
4. Invite staff in Clerk. For each invited Clerk user ID, add a row to `public.staff` (default role `volunteer`). The project owner bootstraps the first `owner` row in the SQL editor; only an owner can change another user's role.
5. Put the Clerk publishable/secret keys and the Supabase URL/publishable key in `.env.local` (see `.env.example`). The file is ignored by Git. The `NEXT_PUBLIC_` values are inlined at **build** time, so they must be present when the app is built, not only when it starts. The service-role key is not used by the app and must never reach the browser.
6. Restart the app. Without both Clerk and Supabase keys it falls back to the localStorage preview.

Deployment, live authenticated end-to-end checks, p95 measurement and submission links still require the owner. The GitHub Actions workflow is committed and pushed.

## Data and privacy

Use made-up names, CNICs and phone numbers only. Until secure mode is enabled, records are stored in **localStorage on the current device**; there is no server, no sign-in and no shared data. Do not use real family details or deploy this preview. In secure mode, access requires a Clerk-authenticated account with a row in `public.staff`, and Supabase RLS enforces record access. Full CNICs are shown only while the registration field is active. Distribution lookup stays hidden even while typing. Saved CNICs are masked everywhere on screen and in the CSV.

## Made by

SMIT BootCamp 8.0
