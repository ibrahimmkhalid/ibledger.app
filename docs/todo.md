# Todo

What's left from the [branch review](income-shares-branch-review.md) and the four agent passes
([1](claude-long-history-walkthrough.md), [2](claude-new-ledger-stress.md),
[3](codex-long-history-stress.md), [4](codex-new-ledger-walkthrough.md)), cut to what I think is
worth doing. The ledger-accuracy findings are fixed: `git log --oneline 686abac..` lists one
commit each. Everything below is still open, most important first in each section.

## Before pushing

1. **`docs/dev-accounts.md` holds four passwords, and the repo is public.** `1597eef` committed
   it to `income-shares`, which isn't pushed yet. Deleting it in a later commit still publishes
   it. Copy it to `.claude/`, which is gitignored, then drop the commit with
   `git rebase --onto 1597eef~1 1597eef`. CLAUDE.md points at `.claude/dev-account.md`, which
   doesn't exist, so that path wants fixing too.
2. **Run the owner checklist** in [progress-tracker.md](progress-tracker.md#for-the-owner-at-the-end).
   It now covers 0011, the backfill check, and 0013 after the deploy.
3. **Check this round's fixes in a browser.** Nothing in `686abac..` has run in a browser. Worth
   seeing in the app:
   - Add income open in one tab, shares changed in another. Save should show "Income shares
     changed" and the new split, with the amount kept. A second Save goes through.
   - A move with the out side cleared and the in side pending. Edit should open two lines, and a
     description-only save should leave both flags alone.
   - A paycheck with $60 Checking/Rent and $40 Cash/Food, filtered to Checking and Food. It
     shouldn't be listed or cleared.
   - Two offsetting entries on a deleted wallet. Deleting either one should be refused.

## Worth doing

1. **Clear pending can act on filters that never loaded.** On Transactions, Apply sets the new
   filters before the refresh succeeds. If the refresh fails, the old cards and count stay on
   screen while Clear uses the new filters, so the confirm can understate what it clears. Commit
   filters, URL, rows and count together after a successful load, and disable Clear until then.
   `src/app/tracker/transactions/page.tsx`.
2. **Desktop dialogs don't scroll.** `DialogContent` is fixed and centred with no height cap, so
   a tall shares grid or income breakdown can push Save off a laptop screen. Only the phone
   drawer scrolls. Cap the desktop dialog at the viewport and scroll the body in
   `src/app/tracker/components/responsive-modal.tsx`. Check at 768px high with 30 share pairs.
3. **A failed first load leaves Setup and onboarding stuck.** Setup ignores a failed initial
   funds or wallets load, so the card shows empty with Add enabled and Refresh hidden.
   Onboarding shows its skeleton forever when bootstrap fails. Carry the failure into the card,
   wait for both lists before enabling the shares grid, and give onboarding a retry.
   `src/app/tracker/setup/setup-editor.tsx`, `src/app/tracker/onboarding/page.tsx`.
4. **Undo after leaving Transactions writes the old query.** The toast's Undo calls the
   Transactions page's refresh with the filters from before the clear. Pressed from Setup, it
   writes the Transactions query onto Setup's URL. Undo should call `mark-pending` and refresh
   only the view that's mounted, with its current query.
5. **A bookmark past the last page shows "No transactions yet."** The API answers page 2 of a
   one-page list with "Invalid page", and the empty state reads as an empty ledger. Fall back to
   page 1 and fix the URL. The URL parser in `src/app/tracker/lib/transactions-page-query.ts`
   also accepts `2026-02-30`, which the API rejects. `parseDateParam` already has the check.
6. **The shares total and Save update only on Enter or when a cell loses focus.** While the
   last share is being typed, the total still reads short and Save stays disabled. Show both
   from the typed text. Seen in the long-history walkthrough.
7. **Onboarding drops unsaved edits on a step switch.** Pressing How to use mid-onboarding
   unmounts the editor and loses a shares draft without asking. Unsaved renames aren't covered by
   the shares-only guard in Setup either.
8. **The phone + button covers the last Funds row.** Seen at one scroll position over a pending
   figure. Bottom padding the height of the button on the phone tracker pages should clear it.

## Needs a decision

1. **Overview and Analytics disagree on an overspent fund.** Overview clamps a fund at $0.00 and
   charges Savings. The Balance fund trend plots the raw figure, so Fun shows near -$4 there and
   $0.00 on Overview. Both Claude passes hit it. I'd run `applySavingsDeficitClamp()` per period
   in the fund trend so the two agree. The clamp is total-preserving, so wallet totals don't move.
2. **Analytics filters reset on navigation.** Transactions keeps its filters in the URL;
   Analytics goes back to Past 6 months. Same `history.replaceState` approach as G6 if you want
   parity.
3. **Direction under a wallet or fund filter.** Direction compares the whole event's net, so an
   $80 out of A and $20 into B nets to -$60, and filtering to B and Out lists a +$20 card. Either
   compare the matching lines, or record it next to the Minimum and Maximum note in
   `docs/CONTEXT.md`.
4. **A quiet wallet drops off the Balance chart.** G39 fills periods only when the range has a
   posting, so a wallet with an opening balance and no activity disappears when filtered alone.
   Generate the periods from the range bounds if it should draw a flat line.

## Recheck before fixing

- One snapshot showed an "Add transaction" dialog with a split's lines right after its details
  closed. Not reproduced. Watch the close transition.
- A Minimum above Maximum gave no visible toast on a phone. The validation and toast exist, so
  check whether the toast renders off-screen before changing anything.
- The dev console warned about a missing `aria-describedby` on a `DialogContent`. The expanded
  chart and `ResponsiveModal` already pass it, so find which dialog warns first.

## Watch for

- Two offsetting entries on a deleted wallet or fund can no longer be deleted one at a time,
  since each delete alone leaves money behind. Nothing on the dev branch is in that state. If
  someone hits it, deleting both in one request is the smallest fix.

## Left alone

- The header overflows at 280px. It fits at 320 and 375, and I wouldn't chase 280.
- The first weekly label reads Monday June 8 while totals start June 13. The bucket is the week
  of June 8, so the label is right.
- One Transactions response after Undo reported a count of 0, and the next read was correct. The
  count and page queries run separately. Not reproduced.
- Creates and edits check that their wallets and funds are live before the write transaction,
  so a retire landing between the two could post into a hidden wallet. That needs the same empty
  wallet retired and written to within milliseconds.
- Undo after the cleared event changed in another tab restores by row id. It needs an edit in
  another tab inside the toast's lifetime.
- The first load test's four DELETE 500s. Every cleanup since, over 1,900 deletes, went through
  without a retry, and deletes now run in a transaction under the per-user lock.
