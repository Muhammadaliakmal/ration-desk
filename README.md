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
- [ ] Low-stock warnings: blocked until the client confirms threshold quantities.
- [~] Supabase persistence, Google sign-in and role-based access: code is in the repository; live setup and verification are pending (see below).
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

## Secure Supabase mode (setup pending)

The repository contains `supabase/migrations/0001_initial_schema.sql` (tables, constraints, RLS policies, role guard and atomic `add_stock`, `distribute_ration` and `set_review_status` functions), `supabase/tests/access_checks.sql`, server-only data access in `lib/desk-data.ts`, protected API routes, Google sign-in pages and a Next.js 16 Proxy for session refresh.

The migration has been applied to the configured Supabase project and `supabase/tests/access_checks.sql` ran there successfully. Unauthenticated reads return zero rows on all desk tables. Both SQL files are also exercised locally by `npm test` against an embedded Postgres engine.

To finish secure mode:

1. (Done) Apply the migration SQL and run `supabase/tests/access_checks.sql`. `node --env-file=.env.local scripts/supabase-live-check.mjs` checks connectivity and RLS without printing credentials.
2. Enable Google as a Supabase Auth provider and invite staff accounts. New accounts become volunteers; the owner role must be assigned in the `staff` table by the project owner.
3. (Done) `.env.local` holds the project URL and publishable key and is ignored by Git. The service-role key is optional for the app and must never be sent to the browser.
4. Restart the app. Without a publishable key it falls back to the localStorage preview.

Google OAuth client credentials, staff invitations, deployment and submission links still require the owner. The GitHub Actions workflow is committed and pushed.

## Data and privacy

Use made-up names, CNICs and phone numbers only. Until secure mode is enabled, records are stored in **localStorage on the current device**; there is no server, no sign-in and no shared data. Do not use real family details or deploy this preview. Full CNICs are shown only while the registration/lookup field is active and are masked everywhere else.

## Made by

SMIT BootCamp 8.0
