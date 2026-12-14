# Claude mobile stress test on a new ledger

Claude Sonnet 5.5 ran about 40 sequences through the UI on `income-shares`
at `1597eef`. The reviewer used User 2 in an incognito tab at 375 × 740 and
resized to 280 and 320 pixels wide. The landing page and onboarding supplied
the product context. The reviewer had no tracker, code or prior review findings.

Wallet and fund totals reconciled throughout. The main discrepancy was how
Overview and Analytics displayed the same overspent fund.

## Findings

### Medium priority. Two views give different balances for Fun

With $0.01 cleared in Fun, record a $4.00 outflow, clear it and compare
Overview with Analytics → Balance → Fund trend.

- Overview showed Fun at $0.00 with "Overspent $3.99" and Savings at −$3.94.
- The chart showed Fun near −$4 and Savings near zero. The reviewer estimated
  these values from the image and axis labels. Money out by fund showed a net
  of −$3.99 for Fun.

A follow-up code check explains why. [Overview](../src/app/api/tracker/overview/route.ts#L148)
moves deficits to Savings for display. [Analytics](../src/app/api/analytics/route.ts#L454-L477)
adds each fund's net to its own opening balance, and the [chart](../src/app/tracker/analytics/charts.tsx#L746-L755)
plots that raw value. The difference affects individual fund balances. The
ledger total still reconciles. Decide whether Balance should use the Overview
rule or explicitly identify the raw values.

### Low priority. Invalid filter bounds gave no visible feedback

On Transactions, setting Minimum to $3 and Maximum to $1 and pressing Apply
twice left "No filters applied" on screen. The reviewer saw no message.
Changing Maximum to $5 worked. The [validation](../src/app/tracker/transactions/page.tsx#L107-L115)
and [error toast](../src/app/tracker/transactions/page.tsx#L453-L465) exist.
Recheck toast visibility on a phone before changing validation.

### Low priority. Shares changed on blur without an explanation

Typing 20.25 and 19.25 resulted in 20.5% and 19%. Tab and Save committed
the changes. The [half-point rule](../src/lib/income-shares.ts#L62-L64) is
intentional. A follow-up check showed that 19.25 rounds to 19.5 with room
available and caps at 19 with only 19 points available. The reviewer didn't
record the ceiling for that cell.

### Low priority. The header overflowed at 280 pixels

On Transactions the document measured 314 pixels wide. The theme and account
controls extended past the right edge. The page fit at 320 and 375 pixels.

## Other observations

- Closing and reopening the shares editor retained unsaved changes. The page
  behind it kept showing the saved split. This matches the intended behavior.
- A Pending filter with $3 to $5 bounds excluded a receipt with a $4 line and
  a net of −$2.50. The range applies to the absolute event net.
- The Next.js development badge blocked a pointer click on Delete at the
  bottom left of a dialog. The reviewer activated it programmatically.
  This interference belongs to the development environment.

## Checks that passed

- At 20.5%, 19% and 60.5%, a $0.07 payment split into $0.01, $0.01 and
  $0.05. A penny went entirely to Savings. The previews matched the saved
  breakdowns and totals.
- Wallets and funds both showed −$2.43 in one check, with matching pending
  changes of −$2.50. Analytics showed $1.57 in, $4.00 out and −$2.43 net.
  Repeated scale, trend mode and Average changes worked.
- Switching Transaction → Move → Transaction preserved the description,
  amounts and directions. Escape discarded an edited amount and extra line.
  The dialog stayed open across resizes.
- Pasting 12 digits produced $1,234,567,890.12. Backspace, clearing and
  retyping worked. Double-clicking Save or confirming Delete twice produced
  a single change in the tested cases.
- Setup add, rename and delete worked. At 375 pixels a 78-character fund name
  and 150-character description truncated without widening the page. Rapid
  Back and Forward navigation restored filters from the URL.

## Limits and cleanup

This pass skipped desktop, the separate guide, theme switching, other time
zones, midnight rollover, date ranges, pagination, wallet and fund filters,
Clear all pending and clearing pending income. The reviewer used no API or
database checks.

User 2 completed first-run onboarding. The reviewer removed the test income,
mixed receipt, move, two funds and Card wallet, restored 100% Savings in Bank,
and reloaded. Only Bank and Savings remained, balances were $0.00 and no
transactions appeared. Onboarding remains complete. The reviewer signed out
and closed the tab. The UI couldn't verify retained soft-deleted rows.
