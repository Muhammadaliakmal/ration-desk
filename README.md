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

To switch on secure mode:

1. Apply the migration SQL in the Supabase SQL editor, then run `supabase/tests/access_checks.sql` in a throwaway project. Both SQL files are already exercised locally by `npm test` against an embedded Postgres engine.
2. Enable Google as a Supabase Auth provider and invite staff accounts. New accounts become volunteers; the owner role must be assigned in the `staff` table by the project owner.
3. Fill `.env.local` with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and a server-only `SUPABASE_SERVICE_ROLE_KEY`. Never commit `.env.local` or send the service-role key to the browser.
4. Restart the app. Without a publishable key the app remains in localStorage preview mode.

Live connectivity checks, deployment and submission links are still pending the owner's credentials and migration setup. The CI workflow file is present locally but was excluded from the pushed commit because the Git OAuth token lacks the `workflow` scope; add it with an authorized account.

## Data and privacy

Use made-up names, CNICs and phone numbers only. Until secure mode is enabled, records are stored in **localStorage on the current device**; there is no server, no sign-in and no shared data. Do not use real family details or deploy this preview. Full CNICs are shown only while the registration/lookup field is active and are masked everywhere else.

## Made by

SMIT BootCamp 8.0
