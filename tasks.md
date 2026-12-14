# Tasks: Ration Desk

- Specification: [specs.md](./specs.md)
- Status: Draft
- Scope: Features 1-4 first with temporary localStorage; Supabase persistence and authentication follow

> Complete Steps 1-5 before Step 6. Keep each task small enough for one focused session (about 30 minutes or less); split a task if it grows. For each feature, write and run its tests before implementing its code. Do not mark a task done until its check passes.

## Working rules

- Work directly on `main`; do not create feature branches or pull requests.
- Make one short, precise commit per completed feature, after that feature's tests and build pass, then push it to `main`.
- Add tests for the acceptance criteria IDs listed in each task. Test names should include those IDs.
- First run new tests against the unimplemented behavior and confirm they fail for the expected reason. Do not skip, delete or weaken tests to make a task pass.
- Keep the public function names, inputs and outputs in `lib/ration-desk.ts` unchanged; hidden tests depend on that contract.
- Keep business rules in `lib/ration-desk.ts` independent of React and storage code. Use localStorage only in the app layer during Steps 1-5, with fictional data. Step 6 replaces this temporary persistence with a separate server-only Supabase layer.
- Supabase credentials, schema, auth and role enforcement are deferred until Step 6. Do not use real family data or deploy the temporary localStorage app.
- Show `review` statuses, but do not expose a status-changing action until server-side authentication and Supabase RLS are implemented in Step 6.
- R14 threshold values are deferred by the client. Continue confirmed stock work, show that low-stock alerts are pending, and do not invent threshold quantities.
- Ask before installing packages or adding tools. Never commit `.env.local`, credentials, service-role keys or real family data.
- Use made-up data only. Do not start a task whose behavior depends on an unanswered client question; get the answer and update `specs.md` first.

## Step 0: Decisions and shared setup

- [x] **0.1 Confirm income decisions (R6, R8).** | Files: `specs.md` | Done when: Rs 0 is valid, negative income is rejected, and fractional income-per-person is rounded to the nearest rupee with half values rounded up in the spec.
- [x] **0.2 Confirm CNIC entry behavior and low-stock thresholds (R9, R14).** | Files: `specs.md` | Done when: full CNIC visibility is limited to the active registration field; R14 is defined as at-or-below, with threshold quantities/scope explicitly pending and dependent tests/implementation blocked.
- [x] **0.3 Confirm review and distribution decisions (R16, R18, R21).** | Files: `specs.md` | Done when: review outcome, `Asia/Karachi` calendar-month limit, refusal priority and successful-only sequential slip numbering are documented.
- [x] **0.4 Confirm report and quality decisions (R26, project-wide UX/performance).** | Files: `specs.md` | Done when: CSV columns and row coverage are specified; p95 under 1 second is defined for production over 4G from action to visible result, including Next.js/Supabase/rendering; UI acceptance includes mobile/desktop, keyboard access, labels, visible focus, WCAG 2.2 AA contrast and owner review.
- [x] **0.5 Confirm Supabase data access and privacy before connecting records.** | Files: `specs.md` | Done when: only invited Google accounts may access records, volunteers are the default role, only the project owner manages invitations/roles, supervisor actions are role-protected, and server plus Supabase RLS enforcement is required; use fictional data only during development.
- [x] **0.6 Review and approve the root specification.** | Files: `specs.md` | Done when: confirmed answers are recorded, R14 threshold quantities and scope remain explicitly pending with dependent work blocked, and the document is marked `Checked`.
- [x] **0.7 Commit and push the approved root documents directly to `main`.** | Files: `specs.md`, `tasks.md`, `AGENTS.md`, `.github/pull_request_template.md` | Done when: the reviewed root documents and direct-main workflow are in one concise commit on `main`; the obsolete PR template and docs PR are removed/closed.
- [x] **0.8 Provision the Supabase project.** | Files: Supabase project settings (managed by the project owner) | Done when: confirmed active on the free plan in Singapore; no payment details or credit card used.
- Supabase setup, database integration and authentication are scheduled after feature work in Step 6.

## Step 1: Feature 1 — Families

### Tests first

- [x] **1.1 Start Feature 1 directly on `main`.** | Files: current Git branch | Done when: `main` contains the checked spec/task list; database and authentication work is explicitly deferred to Step 6.
- [x] **1.2 Write family tests for R1, R2, R3 and R4.** | Files: `tests/01-families.test.ts` (new) | Done when: tests cover required name, valid/invalid CNIC format, valid/invalid phone format and allowed/disallowed areas.
- [x] **1.3 Write family tests for R5 and R6.** | Files: `tests/01-families.test.ts` | Done when: tests cover member limits 1 and 20, invalid values 0/21/fraction, whole-rupee income and the resolved income boundary behavior.
- [x] **1.4 Write family tests for R7 and R8.** | Files: `tests/01-families.test.ts` | Done when: duplicate CNIC is refused and all confirmed eligibility boundaries have tests with their R8 IDs.
- [x] **1.5 Write family tests for R9-R10 and localStorage persistence, then confirm the red baseline.** | Files: `tests/01-families.test.ts`, storage tests | Done when: CNIC display masking, no-save-on-invalid behavior and localStorage persistence are tested, and new rule tests fail for the expected unimplemented behavior.

### Implementation and screen

- [x] **1.6 Implement family input validation for R1, R2, R3 and R4.** | Files: `lib/ration-desk.ts` | Done when: valid required fields pass, invalid name/CNIC/phone/area return clear failures, and nothing invalid is saved.
- [x] **1.7 Implement member and income validation for R5 and R6.** | Files: `lib/ration-desk.ts` | Done when: confirmed boundary cases pass and invalid values do not change desk data.
- [x] **1.8 Implement duplicate-CNIC refusal and eligibility calculation for R7 and R8.** | Files: `lib/ration-desk.ts` | Done when: duplicate registration is refused and every confirmed income-per-person threshold returns the specified status.
- [x] **1.9 Implement CNIC masking and atomic registration failure for R9-R10.** | Files: `lib/ration-desk.ts` | Done when: the mask matches `42101-*******-1` and any failed registration leaves all saved data unchanged.
- [x] **1.10 Build the family registration form.** | Files: `app/families/page.tsx` (new), shared app components/styles as needed | Done when: all required fields, area choices, validation errors and registration result are usable.
- [x] **1.11 Build the family list and safe CNIC display.** | Files: `app/families/page.tsx`, shared app components/styles as needed | Done when: name, masked CNIC, area, members and status display correctly and the full CNIC is not shown outside the confirmed input behavior.
- [x] **1.12 Persist family reads/writes in localStorage.** | Files: app-level storage helper, family screen, related tests | Done when: successful families persist after refresh in the current browser; duplicate-CNIC failures remain clear and do not create partial records.
- [x] **1.13 Run Families tests and build.** | Files: `tests/01-families.test.ts`, affected app files | Done when: focused tests, `npm test` and `npm run build` pass.
- [x] **1.14 Check Families manually on mobile and desktop.** | Files: affected `app/` files | Done when: made-up family data can be registered, listed and refreshed with the expected status and safe CNIC display.
- [x] **1.15 Commit and push Families to `main`.** | Files: Families changes | Done when: self-review is complete, required tests/build pass, and one short, precise feature commit is pushed to `main`.

## Step 2: Feature 2 — Stock

### Tests first

- [x] **2.1 Start Feature 2 on `main`.** | Files: current Git branch | Done when: the Families commit is on `main` and R14 is explicitly deferred without blocking confirmed stock work.
- [x] **2.2 Write stock tests for R11 and R12.** | Files: `tests/02-stock.test.ts` (new) | Done when: tests cover zero initial stock, units, successful additions, and refusal of zero, negative, fractional and unknown-item additions without changes.
- [x] **2.3 Write package tests for R13.** | Files: `tests/02-stock.test.ts` | Done when: tests verify Small and Large contents and the 4-to-5-member boundary.
- [ ] **2.4 BLOCKED — Write low-stock tests for R14 after thresholds are confirmed.** | Files: `tests/02-stock.test.ts` | Done when: tests cover each approved threshold and equality behavior, and fail for the expected reason before implementation.

### Implementation and screen

- [x] **2.5 Implement initial stock, safe additions and stock reads (R11, R12).** | Files: `lib/ration-desk.ts` | Done when: all five items start at zero and only valid positive whole-number quantities update the selected item.
- [x] **2.6 Implement package selection and exact amounts (R13).** | Files: `lib/ration-desk.ts` | Done when: family sizes 1-4 receive Small and sizes 5+ receive Large with the specified amounts and units.
- [ ] **2.7 BLOCKED — Implement low-stock warnings (R14).** | Files: `lib/ration-desk.ts` | Done when: the result names exactly the items meeting the client-confirmed thresholds and updates as stock changes.
- [x] **2.8 Build the stock entry form, inventory table, threshold-pending notice and package reference.** | Files: `app/stock/page.tsx` (new), shared app components/styles as needed | Done when: volunteers can add stock and see all five quantities, units, both package definitions, and a clear notice that thresholds are pending.
- [x] **2.9 Persist stock reads/writes in localStorage.** | Files: app-level storage helper, stock screen, related tests | Done when: valid additions persist after refresh in the current browser, invalid additions change nothing, and stock cannot be stored below zero.
- [x] **2.10 Run Stock tests and build.** | Files: `tests/02-stock.test.ts`, affected app files | Done when: focused tests, `npm test` and `npm run build` pass.
- [x] **2.11 Check Stock manually on mobile and desktop.** | Files: affected `app/` files | Done when: stock can be added with made-up data, the table/package reference is correct, and the R14 pending notice is visible.
- [x] **2.12 Commit and push confirmed Stock operations to `main`.** | Files: Stock changes | Done when: non-R14 stock behavior, tests and build pass, R14 remains explicitly blocked, and one short, precise feature commit is pushed to `main`.

## Step 3: Feature 3 — Distribution

### Tests first

- [x] **3.1 Start Feature 3 on `main`.** | Files: current Git branch | Done when: confirmed Stock operations are on `main`; distribution rules are settled; R14 and supervisor authorization remain explicitly deferred.
- [x] **3.2 Write eligibility and registration tests for R16 and R17.** | Files: `tests/03-distribution.test.ts` (new) | Done when: eligible, review, not-eligible and unregistered CNIC outcomes are covered with clear refusal assertions.
- [x] **3.3 Write monthly-limit tests for R18.** | Files: `tests/03-distribution.test.ts` | Done when: same-period repeat distribution is refused and boundary cases match the confirmed month/timezone rule.
- [x] **3.4 Write stock, refusal-atomicity and slip tests for R15, R19, R20 and R21.** | Files: `tests/03-distribution.test.ts` | Done when: tests cover Small/Large packages, exact stock, a shortage in any item, unchanged stock on refusal, slip results and the no-negative-stock invariant.
- [x] **3.5 Run tests and confirm the distribution tests fail for the expected reason.** | Files: `tests/03-distribution.test.ts` | Done when: new tests are red before implementation and existing tests remain unchanged.

### Implementation and screen

- [x] **3.6 Implement distribution eligibility and duplicate-month checks (R16, R17, R18).** | Files: `lib/ration-desk.ts` | Done when: only eligible registered families can proceed and repeat distributions follow the confirmed monthly rule.
- [x] **3.7 Implement atomic stock sufficiency checks and deductions (R19-R20, R15).** | Files: `lib/ration-desk.ts`, related tests | Done when: distribution checks all five items before changing anything, commits all deductions together on success, and no refusal can partially change stock or mark a family served.
- [x] **3.8 Implement slip numbering for successful distributions (R21).** | Files: `lib/ration-desk.ts`, related tests | Done when: each successful distribution has a slip number following the confirmed format and refused attempts follow the confirmed rule.
- [x] **3.9 Build the distribution form and successful ration slip view.** | Files: `app/distribution/page.tsx` (new), shared app components/styles as needed | Done when: CNIC and date fields work, date defaults to today, success shows required family/package details with masked CNIC, and refusals explain the reason.
- [x] **3.10 Run Distribution tests and build.** | Files: `tests/03-distribution.test.ts`, affected app/database files | Done when: focused tests, `npm test` and `npm run build` pass.
- [x] **3.11 Check Distribution manually with made-up data.** | Files: affected `app/` files | Done when: the register-stock-distribute flow succeeds, refusals do not change stock, and the slip shows the required information.
- [x] **3.12 Commit and push Distribution to `main`.** | Files: Distribution changes | Done when: self-review is complete, required tests/build pass, and one short, precise feature commit is pushed to `main`.

## Step 4: Feature 4 — Monthly report

### Tests first

- [x] **4.1 Start Feature 4 on `main`.** | Files: current Git branch | Done when: the Distribution commit is on `main` and the CSV layout is confirmed.
- [x] **4.2 Write report tests for R22, R23 and R24.** | Files: `tests/04-report.test.ts` (new) | Done when: tests cover month totals, empty months, all five areas including zero counts, and all five stock-usage values.
- [x] **4.3 Write not-served and CSV tests for R25 and R26.** | Files: `tests/04-report.test.ts` | Done when: tests cover eligible families not served, exclusion of other statuses, CSV contents and the confirmed column/format decisions.
- [x] **4.4 Run tests and confirm report tests fail for the expected reason.** | Files: `tests/04-report.test.ts` | Done when: new tests are red before implementation and test expectations match the checked spec.

### Implementation and screen

- [x] **4.5 Implement monthly report aggregation (R22, R23, R24, R25).** | Files: `lib/ration-desk.ts`, related tests | Done when: totals are limited to the selected month and include every area/item, zero values and the correct eligible not-served families.
- [x] **4.6 Implement CSV export (R26).** | Files: report module and related tests | Done when: the CSV uses the confirmed columns/order, downloads for the chosen month and preserves the report's values.
- [x] **4.7 Build the monthly report screen.** | Files: `app/report/page.tsx` (new), shared app components/styles as needed | Done when: month selection, totals, all areas/items, masked not-served family details and CSV download are available.
- [x] **4.8 Run Report tests and build.** | Files: `tests/04-report.test.ts`, affected app files | Done when: focused tests, `npm test` and `npm run build` pass.
- [x] **4.9 Check the Report and CSV manually.** | Files: affected `app/` files | Done when: the month report is correct and the downloaded CSV opens in Excel with matching numbers.
- [x] **4.10 Commit and push the Report to `main`.** | Files: Report changes | Done when: self-review is complete, required tests/build pass, and one short, precise feature commit is pushed to `main`.

## Step 5: Verify the feature-first build

- [x] **5.1 Check navigation, responsive behavior and the agreed UI/accessibility criteria across all feature screens.** | Files: affected `app/` files | Done when: every screen links to the others and the complete workflow meets the agreed mobile, desktop and UI checks.
- [x] **5.2 Run the full test suite and production build on `main`.** | Files: project, `specs.md` | Done when: `npm test` and `npm run build` pass on `main`, and the root spec is marked `Done`.
- [x] **5.3 Run an end-to-end desk workflow with made-up data.** | Files: none unless a defect is found | Done when: register, stock, distribution and report work in sequence and data persists after refresh in the current browser; no real personal details are used.
- [x] **5.4 Set up GitHub Actions checks.** | Files: `.github/workflows/tests.yml` (new) | Done when: pushes to `main` run dependency install, `npm test` and `npm run build`, and the workflow is pushed with authorized GitHub permissions.
- [x] **5.5 Update the README for the feature-first build.** | Files: `README.md` | Done when: current functionality, localStorage limitations and the deferred Supabase/auth phase are described accurately; no live-app claim is made.

## Step 6: Supabase, authentication and production readiness

> The migration was applied to the hosted Supabase project and the access-policy checks ran there successfully; unauthenticated reads return zero rows on every desk table (PA1/PA2 verified live). The publishable key is configured in ignored `.env.local`. Remaining owner actions: obtain Google OAuth client credentials, enable the provider, invite staff and assign the first owner role, then deploy and measure the production p95.

- [x] **6.1 Configure local Supabase environment safely.** | Files: `.env.example`, `.env.local`, `.gitignore` | Done when: only variable names/placeholders are committed, local credentials stay in ignored `.env.local`, and no service-role key is exposed to browser code.
- [x] **6.2 Approve and add the Supabase client dependency.** | Files: `package.json`, `package-lock.json` | Done when: the package choice is confirmed, permission to install is given, and the dependency is recorded in both manifests.
- [x] **6.3 Write Supabase integrity and access-policy checks before migrations.** | Files: `supabase/tests/access_checks.sql` (new) | Done when: checks cover unique CNICs, non-negative stock, distribution atomicity, invited-account access, volunteer/supervisor/owner permissions and RLS; any extra test tooling is approved first. Written; execution needs a live project.
- [x] **6.4 Create the family, stock, user-role and access-policy schema.** | Files: `supabase/migrations/0001_initial_schema.sql` (new) | Done when: migrations support family records, unique CNICs, the five stock items, role assignments, non-negative stock and RLS policies matching PA1-PA6. Applied to the hosted project.
- [x] **6.5 Create the distribution schema and atomic stock operation.** | Files: `supabase/migrations/0001_initial_schema.sql` (new), `supabase/tests/access_checks.sql` | Done when: distribution records enforce the confirmed monthly limit and a distribution can deduct all required stock and record the ration as one all-or-nothing operation. Applied and verified on the hosted project.
- [ ] **6.6 Configure Google OAuth and owner-managed staff invitations.** | Files: Supabase Auth provider settings, approved-user/role management path | Done when: only project-owner-invited Google identities can access the app and new approved accounts default to volunteer. Blocked: dashboard configuration only the project owner can perform.
- [ ] **6.7 Implement server-side authentication and role checks.** | Files: `proxy.ts`, `app/api/desk/**`, `app/auth/**`, `app/login/page.tsx`, tests | Code implemented (PA1-PA6 enforced in Proxy, route handlers and RLS); live verification still pending.
- [x] **6.8 Replace temporary localStorage persistence with a server-only Supabase data-access layer.** | Files: `lib/desk-data.ts`, `lib/client-data.ts`, affected feature screens | Done when: server code can load/save project data, privileged credentials cannot enter client bundles, and `lib/ration-desk.ts` remains database-independent. The preview falls back to localStorage only when no publishable key is configured.
- [x] **6.9 Verify Supabase connectivity with made-up data.** | Files: `scripts/supabase-live-check.mjs`, `supabase/tests/access_checks.sql` | Done: project reachable, RLS hides all desk tables from unauthenticated readers, and the fictional-data checks ran on the hosted project and rolled back.
- [ ] **6.10 Run authenticated end-to-end and deployment checks.** | Files: project, deployment settings | Done when: register, stock, distribution and report work across approved devices; the agreed production p95 target is measured after deployment is approved; no secrets or real personal details are exposed.
- [ ] **6.11 Update project documentation and submit required links.** | Files: `README.md` | Done when: repository and live-app details are accurate and required submission links are ready.

## Step 7: Replace Supabase Auth with Clerk

> User decision 2026-12-14: Clerk handles sign-in (Google social connection); Supabase remains the database. Roles stay in `public.staff`, now keyed by Clerk user ID. RLS reads the Clerk ID from `auth.jwt()->>'sub'`.

- [x] **7.1 Record the Clerk decision in `specs.md` and this task list.** | Files: `specs.md`, `tasks.md` | Done when: Clerk is the documented auth provider, Supabase remains the DB, and PA1-PA6 refer to Clerk identities.
- [x] **7.2 Add the Clerk dependency and environment placeholders.** | Files: `package.json`, `package-lock.json`, `.env.example` | Done when: `@clerk/nextjs` is installed and `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`/`CLERK_SECRET_KEY` are documented without values. (Installed `@clerk/nextjs` 7.15.0.)
- [x] **7.3 Migrate the Supabase schema to Clerk identities.** | Files: `supabase/migrations/0002_clerk_auth.sql`, `supabase/tests/access_checks.sql`, `tests/06-migration.test.ts` | Done when: `staff` and audit rows use text Clerk IDs, RLS/role helpers use the JWT `sub` claim, and migrated access checks pass locally. (`tests/06-migration.test.ts`: 7/7 pass.)
- [x] **7.4 Replace the server auth layer with Clerk.** | Files: `proxy.ts`, `app/layout.tsx`, `lib/clerk/config.ts`, `lib/supabase/server.ts`, tests | Done when: Clerk middleware/provider protect routes, Supabase uses the Clerk `supabase` JWT, and `requireStaff()` reads the role from `staff` by Clerk ID (PA1-PA6). (`tests/06-clerk-auth.test.ts`: 7 tests.)
- [x] **7.5 Replace the sign-in, callback and sign-out flows.** | Files: `app/login/page.tsx`, `app/auth/callback/route.ts`, `app/auth/signout/route.ts`, `lib/client-data.ts` | Done when: clerk sign-in works when configured, uninvited users are refused, sign-out clears the Clerk session, and the localStorage preview still works without keys.
- [x] **7.6 Run tests/build and document the owner setup.** | Files: tests, `README.md` | Done when: `npm test` and `npm run build` pass; README documents Clerk keys, the `supabase` JWT template, Supabase third-party auth, staff invitations and owner bootstrap. (102 tests pass; production build passes.)

## Deferred client changes

The assignment expects two client change cards, but their contents are not available yet. Do not invent these tasks or implement changes in advance.

- Change Card 1: when it arrives, update `specs.md` first, add acceptance criteria, then make one short commit directly on `main` after tests and build pass.
- Change Card 2: when it arrives, follow the same spec-first, tests-first direct-main workflow.

## Blocked / not included

- Tasks that depend on unanswered questions remain blocked until the answer is written in `specs.md`.
- Do not deploy or populate the app with real family data until the data-access/privacy model is explicitly approved.
