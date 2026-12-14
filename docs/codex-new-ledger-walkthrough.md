# Codex walkthrough of a new ledger

GPT-6.2 Sol used the desktop app at 1280 × 800 on `income-shares` at `1597eef`.
The reviewer read the tracker and follow-ups before testing User 1.

The ordinary workflow passed. A $10.01 paycheck, two pending expenses and a
move reconciled across the cards, Overview and Analytics. The reviewer found
one possible display issue and no confirmed balance or data defect.

## What to recheck

One snapshot just after closing the split details showed an "Add transaction"
dialog with the split's lines. It was gone on the next snapshot. The reviewer
couldn't reproduce it or confirm a visible flash. No duplicate transaction
appeared. Check the closing transition before treating this as a bug.

## What worked

- The landing example showed December 13, the local date. The footer opened
  How to use. The guide showed the starting wallet and fund and a $1,000
  paycheck split into $200, $300 and $500.
- After sign-in, the new account had Bank, Savings and one 100% share. Finish
  setup opened Overview at $0.00. Adding Cash and Groceries made them available
  in the shares editor.
- Save stayed disabled with 40% unassigned. Closing the editor kept the draft
  and left the saved summary intact. Navigating away prompted for confirmation.
  Cancel preserved the draft.
- With 60% in Savings at Bank and 40% in Groceries at Cash, Add income showed
  $6.01 and $4.00. The saved, cleared paycheck matched. Changing the shares
  back later left the paycheck intact.
- Coffee for $1.25 and a two-line purchase for $3.05 started pending. The
  Pending filter and coffee search offered to clear one entry. Only coffee
  cleared. Undo restored its flag and the previous cleared balances.
- Move opened with distinct wallets and Pending off. Details showed $1.50 and
  both lines. Edit opened Move. Cancelling a $1.99 change restored $1.50.
  Saving $1.75 updated the card and both wallet balances.
- Clicking Bank on Overview opened a filtered URL. The split card showed the
  $1.03 Bank line and details showed all $3.05. The move stayed whole. The
  Transactions navigation link reset the filter.

## Balance check

| View      | Observed                                                                         |
| --------- | -------------------------------------------------------------------------------- |
| Overview  | $10.01 cleared with a pending change of −$4.30                                   |
| Funds     | Groceries went $0.30 over with pending included. Savings absorbed exactly $0.30. |
| Analytics | $10.01 in, $4.30 out and $5.71 net. The move contributed nothing to either flow. |

Linear scale and expanded cash flow worked. Four events didn't trigger pagination.
The page removed an unsupported `pageSize=2` parameter. The
[long-history stress test](codex-long-history-stress.md) covers page 10.

## Session and cleanup

The default localhost session belonged to a different account. The reviewer left
it alone, used the signed-out loopback address and verified User 1 before writing.
The reviewer restored 100% Savings in Bank, removed the four recorded events
(9177, 9183, 9184 and 9187), wallet 41 and fund 74, and compared the wallet,
fund, share and transaction responses with the baseline. They matched. Overview
returned to $0.00.

Onboarding remains complete. Deleted fixtures remain as soft-deleted records.
Sign-out returned to the landing page, the transactions API returned JSON with
status 401, and the reviewer closed the tab.
