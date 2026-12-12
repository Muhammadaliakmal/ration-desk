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
- [ ] Supabase persistence, Google sign-in and role-based access: deferred to Step 6.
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

## Data and privacy

Use made-up names, CNICs and phone numbers only. Records are stored in **localStorage on the current device**; there is no server, no sign-in and no shared data. Do not use real family details or deploy this preview. Full CNICs are shown only while the registration/lookup field is active and are masked everywhere else.

## Made by

SMIT BootCamp 8.0
