# Ration Desk Project Specification

- Status: Done for the feature-first build (Steps 1–5). Supabase is the database; Clerk is the authentication provider (Step 7 migration). R14 low-stock thresholds remain deferred.
- Source: `CLIENT-BRIEF.md` and the project decisions recorded below

This is the single project specification. Requirements for all four features are kept in this root file; do not create separate feature spec files.

## 1. Project overview

Ration Desk is a web app for a welfare desk in Karachi that provides free monthly ration to families. Volunteers currently rely on a register and WhatsApp, which makes duplicate distributions, stock shortages and monthly reporting difficult. The app will help volunteers register families, manage stock, distribute ration fairly and prepare monthly reports. Supervisors check cases marked for review.

### Project goals

- Prevent a family from receiving ration more than once in the agreed monthly period.
- Make family eligibility and distribution decisions clear to volunteers.
- Keep stock quantities accurate and warn about low items.
- Report the number and location of families served and the ration stock used.

### Users

- **Volunteer:** registers families, records incoming stock, distributes ration to eligible families and reviews reports.
- **Supervisor:** checks cases whose eligibility status is `review` and records a final `eligible` or `not eligible` status.
- **Project owner:** invites or provisions staff accounts and is the only role allowed to assign or change staff roles.

## 2. Project-wide requirements and decisions

### Technology

- Frontend: Next.js.
- Backend: Next.js.
- Language: TypeScript.
- Database: Supabase is part of the core project, not a later optional level.
- Implementation sequence: build and verify Features 1-4 first using localStorage and fictional data. Add Supabase persistence, authentication and role enforcement after those features. LocalStorage is temporary and must not be used with real family data or for production.
- Authentication provider: Clerk with its Google social connection. Supabase remains the database and enforces access with RLS. Clerk issues a `supabase` JWT that Supabase validates as a third-party auth provider, so `auth.jwt()->>'sub'` is the Clerk user ID. Supabase Auth itself is not used for staff sign-in.
- Libraries and UI templates may be used if they support the agreed requirements and do not add unnecessary complexity.

The Supabase decision is a project-specific choice. The assignment describes a database as an optional later level; this specification records the user's decision to make Supabase core.

### User experience and performance

- The interface must support mobile and desktop equally.
- Common actions have a response-time target of p95 under 1 second, measured in production over 4G.
- Measure from the user's submission/action until the resulting data or success/error result is visible. Include browser-to-Next.js, Supabase processing and the return/render time.
- Measure family registration, stock addition, ration distribution and monthly report loading as common actions.
- Feature screens must be keyboard-operable, controls must have accessible labels, keyboard focus must be visible, and text/background contrast must meet WCAG 2.2 AA.
- The visual design must be clear and polished for volunteers working at a busy desk and receive project-owner review on mobile and desktop.
- Each feature screen must provide navigation links to the other feature screens.
- Project records must persist in the core Supabase database so they are available after a page refresh and across devices.

### Data and privacy

- Use made-up names, CNICs and phone numbers in development, tests, screenshots and other project examples. Never use real people's details.
- Show a full CNIC only in the registration field while the volunteer is actively entering it. After save, mask it everywhere, using the form `42101-*******-1`.
- Errors and refusals must be clear. When a rule says an operation is refused without changes, no related data may be partially saved or updated.
- Access to the app and its family records requires a Clerk-authenticated account whose Clerk user ID has a row in the Supabase `staff` table. Unauthenticated and uninvited users must not access the app's records.
- The `staff` table is keyed by Clerk user ID (a text value, for example `user_2abc…`), not a Supabase Auth UUID. New invited staff accounts have the volunteer role. Only the project owner may assign or change a user's role; users cannot grant themselves supervisor or owner privileges. The owner bootstraps the first owner row in the Supabase SQL editor.
- Enforce route and action authorization on the server and enforce record access through Supabase Row Level Security (RLS). Hiding a control in the interface is not authorization.

## 3. Feature order and scope

Build the features in this order:

1. **Families:** register a family and decide its eligibility.
2. **Stock:** record incoming flour, rice, sugar, oil and daal; show stock and low-stock warnings.
3. **Distribution:** give eligible families their monthly ration and show a ration slip number.
4. **Monthly report:** report families served by month and area, stock used, and eligible families not served; allow CSV download.

The client may change the rules twice during development. Update this specification with each confirmed change before updating tests or implementation.

### Authentication and role acceptance criteria

Identity is the Clerk user ID from the Clerk session token, read in Supabase as `auth.jwt()->>'sub'`. Clerk handles sign-in; the Supabase `staff` table holds the role for each Clerk user ID.

- **PA1:** Given an unauthenticated user, when a protected app page or data action is requested, then access is denied and no family or stock data is returned.
- **PA2:** Given a Clerk-authenticated but uninvited account, when it requests access to the app, then access is denied and no project data is returned.
- **PA3:** Given an invited Clerk account, when it signs in, then it receives the volunteer role in `public.staff` unless the project owner has assigned a different role.
- **PA4:** Given a volunteer, when they attempt to assign a role or change a family's final review status, then the server and database refuse the action.
- **PA5:** Given the project owner, when they invite a staff account or assign a supervisor role in `public.staff`, then the change is recorded and the user cannot alter their own role.
- **PA6:** Given a supervisor, when they record a final eligibility status for a `review` family, then the status change is authorized and can be audited.

## 4. Feature 1: Families

### Goal and user stories

Volunteers need to register families consistently and understand whether each family may receive ration.

- As a volunteer, I want to record a family's details, so that the desk can assess and serve the correct household.
- As a volunteer, I want to see the family's eligibility status, so that I know whether ration can be distributed or a supervisor must review the case.
- As a volunteer, I want CNICs masked on screen, so that sensitive identity details are not exposed.

### User-visible behavior

- The registration form collects head-of-family name, CNIC, phone, area, family members and monthly household income.
- The family list shows the head-of-family name, masked CNIC, area, member count and eligibility status.
- A successful registration shows the resulting status. A refused registration shows a clear error.

### Rules

- **R1:** A family record requires the name of the head of the family.
- **R2:** CNIC must follow `42101-1234567-1`: five digits, a dash, seven digits, a dash and one digit.
- **R3:** Phone must contain 11 digits and start with `03`, for example `03001234567`.
- **R4:** Area must be one of Naya Nazimabad, Orangi, Korangi, Lyari or Malir.
- **R5:** Family members must be a whole number from 1 through 20.
- **R6:** Monthly income is the whole family's income in rupees and must be a whole number. Rs 0 is valid; negative income is invalid.
- **R7:** A CNIC may be registered only once.
- **R8:** Determine status using monthly income divided by number of family members:
  - Up to and including Rs 8,000 per person: `eligible`.
  - More than Rs 8,000 and up to and including Rs 12,000 per person: `review`; a supervisor must check, and the family receives no ration while under review.
  - More than Rs 12,000 per person: `not eligible`.
  - Round income per person to the nearest whole rupee before applying the thresholds. If the result is exactly halfway between rupees, round up.
- **R9:** The full CNIC may appear only in the active registration field while the volunteer is entering it. After save, mask it everywhere, using `42101-*******-1`.
- **R10:** If registration input is invalid, save nothing and show a clear message.

### Acceptance criteria

- **R1-a:** Given a registration with a head-of-family name, when the family is submitted with otherwise valid details, then the name is recorded.
- **R1-b:** Given the head-of-family name is missing, when the form is submitted, then registration is refused, nothing is saved and a clear error is shown.
- **R2-a:** Given CNIC `42101-1234567-1`, when the family is registered, then the CNIC format is accepted.
- **R2-b:** Given CNIC `4210112345671`, when the family is registered, then it is refused and nothing is saved.
- **R3-a:** Given phone `03001234567`, when the family is registered, then the phone format is accepted.
- **R3-b:** Given phone `0300123456` (10 digits), when the family is registered, then it is refused and nothing is saved.
- **R3-c:** Given phone `04001234567` (11 digits but not starting with `03`), when the family is registered, then it is refused and nothing is saved.
- **R4-a:** Given area `Orangi`, when the family is registered, then the area is accepted.
- **R4-b:** Given area `Gulshan`, when the family is registered, then it is refused and nothing is saved.
- **R5-a:** Given a family with 1 member, when it is registered, then the member count is accepted.
- **R5-b:** Given a family with 20 members, when it is registered, then the member count is accepted.
- **R5-c:** Given 0 members, 21 members or 2.5 members, when the family is registered, then it is refused and nothing is saved.
- **R6-a:** Given a whole-number monthly income of Rs 40,000, when the family is registered, then the income is accepted as the household's monthly income.
- **R6-b:** Given monthly income of Rs 40,000.50, when the family is registered, then it is refused because income must be a whole number of rupees.
- **R6-c:** Given monthly income of Rs 0, when the family is registered with otherwise valid details, then the income is accepted.
- **R6-d:** Given a negative monthly income, when the family is registered, then registration is refused and nothing is saved.
- **R7-a:** Given a family already registered with CNIC `42101-1234567-1`, when another family with the same CNIC is submitted, then the second registration is refused and no duplicate is saved.
- **R8-a:** Given 1 family member and monthly income Rs 8,000, when eligibility is calculated, then status is `eligible`.
- **R8-b:** Given 3 family members and monthly income Rs 24,001 (Rs 8,000.33 per person), when the per-person amount is rounded to the nearest rupee, then status is `eligible`.
- **R8-c:** Given 1 family member and monthly income Rs 8,001, when eligibility is calculated, then status is `review`.
- **R8-d:** Given 1 family member and monthly income Rs 12,000, when eligibility is calculated, then status is `review`.
- **R8-e:** Given 2 family members and monthly income Rs 24,001 (Rs 12,000.50 per person), when the per-person amount is rounded with half values up, then status is `not eligible`.
- **R8-f:** Given 1 family member and monthly income Rs 12,001, when eligibility is calculated, then status is `not eligible`.
- **R9-a:** Given the volunteer is actively entering CNIC `42101-1234567-1` in the registration field, when the field is active, then the full CNIC is visible there.
- **R9-b:** Given a family with CNIC `42101-1234567-1` has been saved, when its information is shown anywhere on screen, then the CNIC appears as `42101-*******-1` and never in full.
- **R10-a:** Given any invalid registration detail, when the form is submitted, then no part of the family record is saved and a clear error identifies the problem.

### Edge cases

- Try CNICs with missing digits, extra digits, misplaced dashes and spaces.
- Try phone numbers with the wrong length, a prefix other than `03`, spaces or non-digits.
- Try member counts at both limits and just outside the limits.
- Try exact eligibility thresholds and fractional per-person results.
- Attempt a duplicate CNIC after a successful registration.
- Verify that validation failure does not create a partial record.

## 5. Feature 2: Stock

### Goal and user stories

Volunteers need an accurate view of ration stock and the standard package quantities before distribution.

- As a volunteer, I want to add incoming stock, so that available quantities stay current.
- As a volunteer, I want to see all item quantities and units, so that I know what can be distributed.
- As a volunteer, I want warnings for low items, so that shortages are visible.
- As a volunteer, I want to see package quantities, so that I know what each family size receives.

### User-visible behavior

- Volunteers can select one of the five items, enter an incoming quantity and submit it.
- A stock table shows all five current amounts with their units.
- Low-stock warnings name each item meeting the client-confirmed rule.
- The Small and Large package contents are visible to volunteers.

### Rules

- **R11:** The five stock items are flour (kg), rice (kg), sugar (kg), oil (litres) and daal (kg). Each starts at 0.
- **R12:** Volunteers may add stock only in a whole-number quantity greater than 0.
- **R13:** Package sizes are:

  | Package | Family size | Flour (kg) | Rice (kg) | Sugar (kg) | Oil (litres) | Daal (kg) |
  |---|---:|---:|---:|---:|---:|---:|
  | Small | 1-4 members | 10 | 5 | 2 | 2 | 2 |
  | Large | 5 or more members | 20 | 10 | 4 | 4 | 4 |

- **R14:** Show a warning naming each item whose stock is at or below its low-stock threshold. The threshold quantities and whether thresholds are shared or item-specific are pending client confirmation.
- **R15:** Stock must never become negative. Distribution must refuse a package when any required item is insufficient, without changing any stock. The no-negative-stock behavior is verified with R19.

### Acceptance criteria

- **R11-a:** Given a new desk, when stock is viewed, then flour, rice, sugar, oil and daal each show 0 with their correct units.
- **R12-a:** Given rice stock is 0, when 25 kg is added, then the action succeeds and rice stock is 25 kg.
- **R12-b:** Given rice stock is 25 kg, when 10 kg is added, then rice stock becomes 35 kg.
- **R12-c:** Given rice stock is 25 kg, when quantity 0 is submitted, then the action is refused and stock remains 25 kg.
- **R12-d:** Given rice stock is 25 kg, when quantity -5 is submitted, then the action is refused and stock remains 25 kg.
- **R12-e:** Given rice stock is 25 kg, when quantity 2.5 is submitted, then the action is refused and stock remains 25 kg.
- **R13-a:** Given a family with 4 members, when its package is selected, then it is Small and contains 10 kg flour, 5 kg rice, 2 kg sugar, 2 litres oil and 2 kg daal.
- **R13-b:** Given a family with 5 members, when its package is selected, then it is Large and contains 20 kg flour, 10 kg rice, 4 kg sugar, 4 litres oil and 4 kg daal.
- **R13-c:** Given a family with 1 member, when its package is selected, then it is Small.
- **R13-d:** Given a family with 20 members, when its package is selected, then it is Large.
- **R14-a:** Given an item's client-confirmed threshold is T, when its stock is exactly T, then the item is included in the low-stock warning.
- **R14-b:** Given an item's client-confirmed threshold is T, when its stock is less than T, then the item is included in the low-stock warning.
- **R14-c:** Given an item's client-confirmed threshold is T, when its stock is greater than T, then the item is not included in the low-stock warning.
- **R14-d:** Given multiple item thresholds are configured, when warnings are checked, then every item at or below its own applicable threshold is named once and no other item is named. Exact threshold quantities remain pending.
- **R15-a:** Given a Large package requires 20 kg flour but only 19 kg flour is available, when distribution is attempted, then it is refused and every stock amount remains unchanged.

### Edge cases

- An unknown stock item must be refused without changing any item.
- Zero, negative and fractional additions must be refused without changing stock.
- A successful addition changes only the selected item's quantity.
- Warnings list each low item once and update when stock changes.
- Stock sufficiency is checked for all five package items; a shortage in any one item refuses the whole distribution.

## 6. Feature 3: Distribution

### Goal and user stories

Volunteers need to give the correct monthly package only to registered eligible families, prevent repeat collections and provide a slip number for each successful ration distribution.

- As a volunteer, I want to look up a family and distribute its package, so that only the correct family receives ration.
- As a volunteer, I want clear refusal reasons, so that I know why a distribution did not happen.
- As a volunteer, I want a slip number after a successful distribution, so that the ration transaction can be referenced.

### User-visible behavior

- The distribution form accepts a CNIC and a date; the date defaults to today.
- On success, the result shows the slip number, family name, masked CNIC, area, date, package size and all five package amounts.
- A refusal explains whether the family is not registered, not eligible, already served during the month or stock is insufficient.

### Rules

- **R16:** Only `eligible` families may receive ration. `review` and `not eligible` families are refused with a clear message. After a supervisor checks a `review` family, the supervisor records a final `eligible` or `not eligible` status; no ration is given before that decision.
- **R17:** A CNIC that is not registered is refused.
- **R18:** A family may receive ration only once in each calendar month, using the `Asia/Karachi` timezone.
- **R19:** Use the package for the family's size. If any one item is insufficient, refuse the distribution and change nothing.
- **R20:** A successful distribution reduces stock by the exact quantities in the family's package.
- **R21:** Every successful ration distribution receives a desk-wide sequential slip number in the format `RD-000001`. A refused attempt does not consume a slip number.
- **Distribution refusal priority:** If multiple checks fail, show the first applicable reason in this order: not registered, review/not eligible, already served this calendar month, insufficient stock.

### Acceptance criteria

- **R16-a:** Given a registered eligible family and sufficient stock, when distribution is requested, then the family may receive its package.
- **R16-b:** Given a registered family with status `review`, when distribution is requested, then it is refused with a clear message and stock is unchanged.
- **R16-c:** Given a registered family with status `not eligible`, when distribution is requested, then it is refused with a clear message and stock is unchanged.
- **R16-d:** Given a family with status `review`, when a supervisor records a final status of `eligible`, then the family becomes eligible for a later distribution request; no ration is distributed by the status change itself.
- **R16-e:** Given a family with status `review`, when a supervisor records a final status of `not eligible`, then the family remains unable to receive ration.
- **R17-a:** Given CNIC `42101-9999999-9` is not registered, when distribution is requested for it, then the request is refused with a clear message and stock is unchanged.
- **R17-b:** Given the requested CNIC is unregistered and stock is insufficient, when distribution is attempted, then the refusal reason is `not registered`.
- **R18-a:** Given a family already served during a month, when another distribution is requested for that family within the same agreed month, then it is refused and stock is unchanged.
- **R18-b:** Given a family was served on 2026-12-31 in `Asia/Karachi`, when it requests ration again on 2027-01-01 in `Asia/Karachi`, then it may be served again if all other rules pass.
- **R18-c:** Given an eligible family already served in the current calendar month and stock is insufficient, when it requests ration again, then the refusal reason is `already served`.
- **R19-a:** Given a family requires more flour than is available, when distribution is attempted, then it is refused and all five stock amounts remain unchanged.
- **R19-b:** Given four package items are sufficiently stocked but one item is short, when distribution is attempted, then it is refused and none of the five stock amounts change.
- **R19-c:** Given an eligible, unserved family has insufficient stock for one or more package items, when distribution is attempted, then the refusal reason is `insufficient stock`.
- **R20-a:** Given a Small package is distributed successfully, when stock is checked afterwards, then flour decreases by 10 kg, rice by 5 kg, sugar by 2 kg, oil by 2 litres and daal by 2 kg.
- **R20-b:** Given a Large package is distributed successfully, when stock is checked afterwards, then flour decreases by 20 kg, rice by 10 kg, sugar by 4 kg, oil by 4 litres and daal by 4 kg.
- **R21-a:** Given a distribution succeeds, when its result is shown, then it includes a slip number.
- **R21-b:** Given the first successful distribution at a desk, when its result is shown, then its slip number is `RD-000001`.
- **R21-c:** Given the next distribution attempt is refused, when another distribution succeeds afterwards, then the successful distribution receives the next sequential number without a gap.

### Edge cases

- Try an unregistered CNIC, each non-eligible status, a duplicate same-month request and insufficient stock.
- Check that a refusal changes neither stock nor the family's served record.
- Check Small and Large packages and stock that exactly matches the package.
- Check the last day of one month and the first day of the next after the client defines the month rule.
- Show the CNIC masked on any distribution confirmation or slip.

## 7. Feature 4: Monthly report

### Goal and user stories

Supervisors and volunteers need a reliable summary of monthly distributions to understand service coverage and stock usage.

- As a supervisor, I want the number of families served in a month, so that I can report the desk's work.
- As a supervisor, I want counts for every area, so that I can compare service coverage.
- As a volunteer, I want monthly stock usage and eligible families not served, so that I can understand what remains to be done.
- As a supervisor, I want to download the report as a CSV, so that I can use the numbers outside the app.

### User-visible behavior

- The report screen lets the user choose a month.
- It shows the served total, counts for all areas, amounts of all five items used, and the names and masked CNICs of eligible families not served.
- A Download CSV action exports the selected month's report.

### Rules

- **R22:** Report how many families received ration in the selected month.
- **R23:** Report the number served in each of the five areas, including areas with zero families served.
- **R24:** Report the amount of each of the five stock items used in the selected month.
- **R25:** List eligible families that did not receive ration in the selected month.
- **R26:** Allow the report to be downloaded as a CSV file that opens in Excel and contains the same report information. Use the columns `month`, `section`, `label`, `value`, `unit`, `family_name` and `masked_cnic`. Include rows for the monthly total, all five areas (including zero counts), all five stock items used, and each eligible family not served. Leave fields that do not apply to a row empty.

### Acceptance criteria

- **R22-a:** Given two successful distributions in 2026-12 and one in 2027-01, when the report for 2026-12 is viewed, then `familiesServed` is 2.
- **R22-b:** Given no successful distributions in 2026-11, when its report is viewed, then `familiesServed` is 0.
- **R23-a:** Given families were served in Orangi and Malir during 2026-12, when the report for that month is viewed, then it shows the correct count for all five areas and shows 0 for every unserved area.
- **R24-a:** Given a Small package was distributed during 2026-12, when that month's report is viewed, then stock used is flour 10 kg, rice 5 kg, sugar 2 kg, oil 2 litres and daal 2 kg.
- **R24-b:** Given no distributions occurred during a selected month, when stock usage is reported, then all five used amounts are 0.
- **R25-a:** Given one eligible family was served and another eligible family was not served during 2026-12, when that month's report is viewed, then the unserved eligible family is listed and the served family is not.
- **R25-b:** Given a family has status `review` or `not eligible` and has not received ration, when the report is viewed, then it is not included in the list of eligible families not served.
- **R26-a:** Given a monthly report is available, when Download CSV is selected, then a CSV file with columns `month`, `section`, `label`, `value`, `unit`, `family_name` and `masked_cnic` is downloaded.
- **R26-b:** Given a report with totals for all five areas and stock items and at least one eligible family not served, when it is exported, then the CSV includes the total row, all five area rows, all five stock-used rows and one not-served row per eligible family.
- **R26-c:** Given the downloaded CSV is opened in Excel, when its values are compared with the on-screen report, then the numbers match and CNICs remain masked.

### Edge cases

- A month with no distributions still shows all five areas and all five stock items with zero values.
- Distributions in another month must not affect the selected month's totals.
- Eligible families with no distribution in the selected month remain in the not-served list.
- CNICs in any report view must be masked.

## 8. Not included

- Editing or deleting family records.
- SMS or WhatsApp messages.
- Printing ration slips.
- Public self-registration or email/password authentication.
- Any behavior not stated in this specification or confirmed by the client.

## 9. Open questions and client answers

| Topic | Question | Status |
|---|---|---|
| R6 income | Is monthly income of Rs 0 valid? Are negative amounts always invalid? | Resolved 2026-12-12: Rs 0 is valid; negative income is invalid. |
| R8 eligibility | How should fractional per-person amounts be handled? | Resolved 2026-12-12: round to the nearest whole rupee; exact half-rupee values round up. |
| R9 CNIC input | When may the full CNIC appear on screen? | Resolved 2026-12-12: it may be visible only in the active registration field while being entered; mask it after save and everywhere else. |
| R14 low stock | What are the low-stock quantities, and are they shared or item-specific? | Client deferred threshold values until later feature work; warning implementation remains blocked. Comparison resolved 2026-12-12: at or below the threshold is low. |
| R16 review | What does the supervisor's review do, and how is its outcome recorded? | Resolved 2026-12-12: supervisor records a final `eligible` or `not eligible` status; no ration is given before the decision. |
| R18 monthly limit | Does "once a month" mean calendar month or a rolling period? Which timezone applies? | Resolved 2026-12-12: calendar month using `Asia/Karachi`. |
| R16-R21 refusal order | If more than one distribution rule fails, which refusal reason should be shown first? | Resolved 2026-12-12: unregistered, review/not eligible, already served this month, insufficient stock. |
| R21 slip number | What format should slip numbers use, and should a refused attempt consume a number? | Resolved 2026-12-12: desk-wide sequence `RD-000001`; refused attempts do not consume a number. |
| Authentication | How do staff sign in, who may access the data and who may grant roles? | Resolved 2026-12-14: Clerk with its Google social connection handles sign-in; Supabase remains the database. Clerk user IDs key the `staff` table; new accounts are volunteers; only the owner assigns roles. Enforce on the server and with Supabase RLS via Clerk JWTs. |
| R16 authorization | How is a supervisor-only status change authorized? | Resolved 2026-12-12: only an authenticated supervisor may change a review status; the server and Supabase RLS enforce this, and the change is auditable. |
| R26 CSV | What exact columns, order, and formatting should the CSV contain? | Resolved 2026-12-12: columns are `month`, `section`, `label`, `value`, `unit`, `family_name`, `masked_cnic`; include report total, every area, every item used and each eligible family not served. Non-applicable fields are empty. |
| Performance | Which environment, network conditions and actions define the p95 under-1-second response target? | Resolved 2026-12-12: production over 4G; time from user action/submission until the resulting data or success/error is visible, including browser, Next.js, Supabase and rendering; measure registration, stock addition, distribution and report loading. |
| UI quality | What visual and accessibility checks define "brilliant and outstanding" for acceptance? | Resolved 2026-12-12: mobile and desktop support, keyboard operation, accessible control labels, visible keyboard focus, WCAG 2.2 AA contrast and project-owner visual review. |

No pending answer should be guessed or presented as a client-approved rule.

## 10. Change log

- v1 (2026-12-12): Consolidated the project overview and all four feature specifications into this root document. Recorded the user's confirmed technology, device, performance and slip-scope decisions; left unresolved client rules open.
- v2 (2026-12-12): Confirmed R6 zero/negative income handling and R8 fractional per-person rounding.
- v3 (2026-12-12): Confirmed R9 registration-field CNIC visibility and that R14 stock at or below the threshold is low; threshold quantities remain pending.
- v4 (2026-12-12): Confirmed supervisor review outcomes, the `Asia/Karachi` calendar month, distribution refusal priority and desk-wide sequential slip numbers.
- v5 (2026-12-12): Confirmed the report CSV structure, production/4G response-time measurement and UI/accessibility acceptance checks.
- v6 (2026-12-12): Confirmed invited Google sign-in, volunteer-by-default roles, owner-managed invitations and role changes, and server/RLS authorization for private records and supervisor review.
- v7 (2026-12-12): Recorded the feature-first implementation sequence using temporary localStorage and fictional data; deferred Supabase/auth until all feature workflows are built and kept supervisor review decisions unavailable until authorization is implemented.
- v8 (2026-12-12): Recorded the client's decision to defer R14 threshold values; do not invent or implement low-stock warnings until item thresholds are approved.
- v9 (2026-12-12): Completed the feature-first build (Steps 1–5): stock, distribution, monthly report, CSV export, an end-to-end workflow check, CI checks and documentation. Marked the specification Done for this build; Supabase/auth and R14 thresholds remain explicitly deferred.
- v10 (2026-12-12): Implemented Step 6 code: Supabase schema and RLS migrations, integrity/policy checks, server-only data access, role enforcement, Google sign-in flow and protected API routes. Live migration application, Google provider setup, credential configuration and verification remain owner actions; R14 thresholds are still pending.
- v11 (2026-12-12): Verified the migration and access-policy SQL locally with an embedded Postgres engine; fixed a non-immutable generated column, an insert into a generated column and owner-bootstrap authorization. Added server data-layer tests with mocked Supabase clients.
- v12 (2026-12-12): Applied the migration and ran the fictional-data access checks on the hosted Supabase project. Confirmed PA1/PA2 live: unauthenticated reads return zero rows on all desk tables. CI workflow pushed with workflow-scoped GitHub authorization. Google OAuth provider, staff invitations and deployment remain owner actions.
- v13 (2026-12-14): Replaced Supabase Auth with Clerk as the sign-in provider. Supabase stays the database; `staff` and audit rows are keyed by Clerk user IDs and RLS reads them from `auth.jwt()->>'sub'`. Supabase third-party auth validates a Clerk `supabase` JWT.
