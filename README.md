# Fuel Delivery Pricing

A TypeScript (Node.js) CLI that prices fuel deliveries from `shipments.json`, applies late-payment interest from `payments.json`, and writes CSV reports to `output/`.

## Parts done

- Task 1: standard prices (`output/task1.csv`)
- Task 2: what-if prices (`output/task2.csv`)
- Bonus 1: date range (`output/bonus1.csv`)
- Bonus 2: late payment interest (`output/bonus2.csv`)
- Bad data report (`output/errors.csv`), always written

## How to run

Requirements: Node.js 20 or newer (npm comes with it).

```bash
npm install     # once, on a fresh computer
npm start       # the run command, no arguments
```

The program reads `shipments.json` and `payments.json` from the folder it is started in and creates `output/` there. It then reads four answers from standard input, one per line: Task 2 VAT, Task 2 excise, Bonus 1 start date, Bonus 1 end date.

```bash
printf "25\n0.52\n2024-01-01\n2024-01-31\n" | npm start
```

```powershell
"25","0.52","2024-01-01","2024-01-31" | npm start
```

To run from a different data folder, start it from that folder: `npm --prefix /path/to/this/repo start`.

Other commands: `npm test` (Vitest unit tests) and `npm run typecheck`.

The repo has an `.npmrc` with `legacy-peer-deps=true`. It avoids a crash in some npm 11 versions when installing Vitest 4, and does not change the runtime code.

## How the program runs

1. Validate `shipments.json`, then write `errors.csv`, `task1.csv` and `bonus2.csv`. Bonus 2 asks nothing, so these files exist even if no input is given.
2. Ask for the custom VAT (%) and gasoline excise, then write `task2.csv`. An answer that is not a number, or is below 0, shows an error and is asked again.
3. Ask for the start and end date, then write `bonus1.csv`. An invalid start date is asked again. An invalid end date, or one before the start, asks only for the end date again.
4. If the input ends before all answers are given, the program prints an error and exits with code 1. Files already written are kept. It never waits forever.

## Date handling

- Accepted formats: `YYYY-MM-DD` and `DD/MM/YYYY`, with exactly 2-digit day and month and a 4-digit year. Spaces around the value are ignored. Anything else is invalid, for example `2024-1-5`, `1/1/2024` or a timestamp.
- The date must exist: month 1–12, and the day must exist in that month. Leap years follow the Gregorian rule, so `2024-02-29` and `2000-02-29` are valid, while `2023-02-29` and `1900-02-29` are not.
- JavaScript `Date` is not used. A date is stored as `{ year, month, day }` and converted to a whole day number (days since 1970-01-01, using Howard Hinnant's `days_from_civil` algorithm). Comparing dates, adding 30 days for the due date and counting late days are plain integer arithmetic, so time zones and daylight saving time cannot shift a result.
- `DueDate` in `bonus2.csv` is always written as `YYYY-MM-DD`.

## Money and rounding

- All amounts use `decimal.js` with round half up; no `number` arithmetic is done on money. Input numbers are turned into decimals from their shortest text form (`0.8775` → `"0.8775"`).
- Each step is rounded to 2 decimals before the next one. Two cases are rounded only at the end, as the task requires:
  - the net fuel price (`volume * basePrice * (1 - discount)`)
  - the multi-day late interest (`GrandTotal * (12% * days before 2024-07-01 + 9% * days from 2024-07-01) / 365`)
- Discount and small-load limits are strict: over 5000 or over 20000 litres, and under 1000 litres.
- All rates, limits and cutoff dates are in `src/config.ts`. `calculateDelivery(shipment, config)` is a pure function with no file or console access.

## Bad data rules

Each rejected record gets one code. Checks run in this order and the first failing check wins:

1. `DUPLICATE_ID`: the same id text appeared earlier, even if that earlier record was rejected. Ids are compared exactly: case is kept and spaces are not trimmed.
2. `MISSING_FIELD`: a field is absent or `null`. An empty or spaces-only `id`, or a record that is not a JSON object, also counts. A missing id is written as an empty `ShipmentID`.
3. `UNKNOWN_TYPE`, then `UNKNOWN_CLIENT`: compared after trimming spaces and ignoring case.
4. `INVALID_DATE`: see the date rules above.
5. `INVALID_VALUE`: a number given as text or another non-number, volume of 0 or less, or a negative distance or basePrice. A distance or basePrice of 0 is allowed.

Payments (Bonus 2): the first usable payment per delivery is used. A payment is skipped if its id is not an accepted delivery or its `paidDate` is missing or invalid. A delivery with no usable payment is unpaid on 2024-07-20. A missing `payments.json` means no payments. An unreadable one prints a warning and the run continues.

CSV output: lines end with `\n`, there are no spaces, the decimal separator is always a dot, there is no thousands separator, and money always has 2 decimals. A cell is quoted only if it contains a comma, quote or line break, which can only happen with an unusual id.

## Project structure

```
src/
  config.ts             rates, limits, cutoff dates; withWhatIf() for Task 2
  money.ts              Decimal setup, round2, formatMoney
  reports.ts            builds the CSV text for each report
  main.ts               file reading, console input, order of the steps
  domain/               pure logic, no I/O
    calendar.ts         date parsing and day arithmetic
    validation.ts       record checks and error codes
    pricing.ts          price of one delivery
    dateRange.ts        Bonus 1 summary
    lateInterest.ts     Bonus 2 payment matching and interest
    numberInput.ts      parsing of the typed VAT and excise values
  io/
    lineReader.ts       reads stdin line by line, safe for piped input
    prompts.ts          ask, check, ask again
    files.ts, csv.ts
tests/                  Vitest unit tests (22)
```

## AI usage

I used **Claude Code** (Anthropic, model Claude Opus 5.5) in VS Code for:

- reviewing the task for edge cases and planning the structure and milestones before coding
- writing the code and unit tests milestone by milestone, with a commit after each one
- checking results: the spec examples and several sample deliveries were also calculated by hand

I reviewed every change and decided the open questions myself, for example that an empty id counts as `MISSING_FIELD` and that a bad end date asks only for the end date again.
