# Client brief: Ration Desk

## Who we are
We are a welfare desk in Karachi. Every month we give free ration to families who need it. Volunteers sit at the desk, register families and hand out ration. A supervisor checks difficult cases.

## Our problem
We use a register and WhatsApp. Some families collect ration twice. Stock runs out without warning. At the end of the month nobody knows how many families we helped.

## What we want
A simple web app for the desk, with 4 features. Build them in this order.

### Feature 1: Families
- R1: Every family needs the name of the head of the family.
- R2: CNIC must look like 42101-1234567-1 (5 digits, dash, 7 digits, dash, 1 digit).
- R3: Phone must be 11 digits and start with 03, like 03001234567.
- R4: Area must be one of: Naya Nazimabad, Orangi, Korangi, Lyari, Malir.
- R5: Family members: a whole number from 1 to 20.
- R6: Monthly income of the whole family: a whole number of rupees.
- R7: The same CNIC cannot be registered twice.
- R8: We decide by income per person (income divided by members):
  - up to Rs 8,000 per person: **eligible**
  - more than Rs 8,000 and up to Rs 12,000: **review** (a supervisor must check; no ration yet)
  - more than Rs 12,000: **not eligible**
- R9: Never show the full CNIC on the screen. Show it like 42101-\*\*\*\*\*\*\*-1.
- R10: If something is wrong, save nothing and show a clear message.

### Feature 2: Stock
- R11: We keep 5 items: flour (kg), rice (kg), sugar (kg), oil (litres), daal (kg). Stock starts at 0.
- R12: Volunteers add stock when it arrives. The quantity must be a whole number above 0.
- R13: Each family gets a package based on its size:

  | Package | Family size | Flour | Rice | Sugar | Oil | Daal |
  |---|---|---|---|---|---|---|
  | Small | 1 to 4 members | 10 | 5 | 2 | 2 | 2 |
  | Large | 5 or more members | 20 | 10 | 4 | 4 | 4 |

- R14: Show a warning when an item is running low.
- R15: Stock can never go below 0.

### Feature 3: Distribution day
- R16: Only eligible families get ration. Review and not-eligible families are refused with a clear message.
- R17: A CNIC that is not registered is refused.
- R18: A family gets ration only once a month.
- R19: The family gets the package for its size. If any item is not enough, refuse and change nothing.
- R20: Giving ration reduces the stock.
- R21: Every ration gets a slip number.

### Feature 4: Monthly report
- R22: How many families got ration in a month.
- R23: How many families got ration in each area (show every area, even 0).
- R24: How much of each item was used in that month.
- R25: Which eligible families did not get ration in that month.
- R26: Download the report as a CSV file.

## Not included in this version
- Deleting or editing families
- SMS or WhatsApp messages
- Printing

## Data
Use only made-up names, CNICs and phone numbers. Never use real people's details.

## Questions?
Some details are missing on purpose. Ask us in the client meeting.
