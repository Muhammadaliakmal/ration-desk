# Plan: Borrow and return books

- Spec: specs/01-loans/spec.md

## 1. Approach
Put all rules in one file of pure functions. The page calls these functions and saves the data in the browser. Write tests for each acceptance criterion first, then build the functions one by one.

## 2. Files
| File | New or changed | What it does |
|---|---|---|
| lib/library.ts | changed | lend, giveBack, dueDate, lateFee |
| tests/01-loans.test.ts | new | tests for L1 to L5 |
| app/loans/page.tsx | new | the loans screen |

## 3. Data
```
{ loans: [ { student: "Sara", copy: "B-12", borrowed: "2026-12-01", returned: null } ],
  unpaid: { "Ali": 30 } }
```

## 4. Functions
| Function | Input | Output | Rules |
|---|---|---|---|
| lend(student, copy, date) | names and date | { ok } or { ok: false, error } | L1, L4, L5 |
| dueDate(date) | borrow date | date 14 days later | L2 |
| giveBack(copy, date) | copy and date | { ok, fee } | L3 |

## 5. Screens
A form with student, copy and date, and a Lend button. A list of books that are out, each with a Return button. The fee shows after a return.

## 6. Test plan
| Test name | Checks criterion | Test file |
|---|---|---|
| L1 third book is accepted | L1-a | tests/01-loans.test.ts |
| L1 fourth book is refused | L1-b | tests/01-loans.test.ts |
| L2 due date is 14 days later | L2-a | tests/01-loans.test.ts |
| L3 no fee on the due date | L3-a | tests/01-loans.test.ts |
| L3 fee is 30 after 3 late days | L3-b | tests/01-loans.test.ts |
| L4 unpaid fee blocks borrowing | L4-a | tests/01-loans.test.ts |
| L5 a copy that is out cannot be lent | L5-a | tests/01-loans.test.ts |

## 7. Risks
- Date maths across months (30 Nov to 1 Dec). Test L2 with an end-of-month date too.
