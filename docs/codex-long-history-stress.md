# Codex stress test with two years of history

GPT-6.2 Sol tested User 3 in two desktop tabs at 1280 × 800. The checkout
was `income-shares` at `1597eef`. The reviewer used the tracker and follow-ups
to choose realistic sequences. The running build was not independently identified.

**Add income saved a different split from its preview in both two-tab trials.**
The totals still reconciled. Checking only the ledger total would miss this
defect.

## Reproduced twice. Income shares changed in another tab

The reviewer rated this P2. Open Add income in tab A and enter an amount.
Leave the dialog open. In tab B, edit the income shares in Setup and save.
Return to A and save the unchanged preview. Open the resulting transaction.

| Amount | Preview still visible in A                 | Saved breakdown           |
| ------ | ------------------------------------------ | ------------------------- |
| $0.03  | Rent $0.02, Savings $0.01, Groceries $0.00 | Savings $0.02, Rent $0.01 |
| $0.01  | Savings $0.01, Rent $0.00                  | Savings $0.00, Rent $0.01 |

The dialog should either save the displayed split or let the user review the
new one. A follow-up code check found that the [dialog](../src/app/tracker/components/income-modal.tsx#L143-L173)
sends no record of the previewed shares. The [save route](../src/app/api/transactions/route.ts#L165-L177)
reads the latest shares under a lock. Compare them with the preview before
writing. Keep the entered amount and request confirmation if they differ.

## Two other observations

- Immediately after Undo, one Transactions response included eight restored
  receipts but reported `totalCount: 0`. The next read returned eight receipts
  and a count of eight. The reviewer saw no lasting inconsistency or confirmed
  UI impact. The [count and page queries](../src/app/api/transactions/route.ts#L38-L61)
  run separately. Whether they saw different stages of Undo remains unverified.
- With Bank selected and Minimum at $1.00, a paycheck appeared as $0.86.
  Details showed the full $1.01. This reproduces the [known limitation](CONTEXT.md#known-debt)
  that amount bounds use the whole event while the card shows the selected portion.

## Test data and checks

The reviewer seeded 197 events from January 2025 through December 2026, with
at most two requests in flight. The history included 46 paychecks, 98 single-line
entries, 30 moves and 23 split receipts. October 2025 was intentionally quiet.
Two bonuses entered in the UI brought the ledger to 199 events and 369 postings.

- Page 10 initially showed 17 entries in the same order after reload. Changing
  a $150 transfer to $150.01 preserved the page and both posting IDs. The
  two lines still netted to zero.
- Filtered clear settled eight receipts and left five other pending events
  alone. Undo restored the original line flags. On a mixed receipt the reviewer
  changed $59.80 to $59.81 and cleared the second line. The third line and
  parent stayed pending.
- After the current shares changed, editing the oldest paycheck from $1,694.12
  to $1.01 preserved its posting IDs and original 45%, 15% and 40% shares.
  The amounts became $0.46, $0.15 and $0.40. The other tab showed the prior
  amount until Refresh.
- Three entries sampled with a fixed random seed matched their inputs in the UI.
  They were a pending $7.33 coffee, a $60 ATM move and an $86.94 three-line receipt.
- All-time monthly Analytics returned 24 periods, including an empty October.
  The reviewer checked Past 7 days, wallet and fund trends and expanded linear
  cash flow. Filtering to 23 card payments produced $0.00 in and $0.00 out.

An independent calculation in cents matched both views.

| Check             | Calculation                              | Result                       |
| ----------------- | ---------------------------------------- | ---------------------------- |
| Analytics         | $72,586.92 in less $29,795.70 out        | $42,791.22 net               |
| Wallets and funds | $43,008.63 cleared with −$217.41 pending | $42,791.22 including pending |

## Cleanup and limits

User 3 started with a new ledger. The reviewer restored 100% Savings in Bank,
removed all 199 events by recorded ID, then removed wallets 43 and 44 and funds
76 and 77. The wallet, fund, share, transaction and Overview responses matched
the post-onboarding baseline. Bank and Savings remained, with no events or
balances. Onboarding remains complete and the deleted fixtures remain as
soft-deleted records. The reviewer signed out and verified both tabs closed.

This pass did not cover mobile or performance under load.
