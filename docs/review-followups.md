# Review follow-ups

Work from a second UI/UX pass over the `income-shares` branch on 2026-12-01, after phases 1 to 5
of `docs/ui-ux-audit.md` shipped, plus a load test with about 2,000 transactions. Status for each
item lives in section 7 of `docs/progress-tracker.md`. Same rules as the tracker: one commit per
item, verify with `bun run typecheck && bun run lint && bun run test`, and leave
`src/app/how-to-use/guide.tsx` to phase 6.

## Owner decisions

- Moves and income start not pending. New transactions still start pending.
- Hidden trend series stay a count ("+2 more"). No list of names.
- Many funds and wallets (10 by 4) are not a common case, so the long phone shares grid at that
  size is left alone.

## Items

R1. Analytics counted moves as income and spending. `applyAmount` in
`src/app/api/analytics/route.ts` sorted every posting by sign, so a $500 Savings → Travel top-up
added $500 to both, and Savings showed as 22% of spending. Postings whose event nets to zero now
count toward net only.

R2. Series colours collided. `keyToColorIndex` hashed ids into 14 colours, so two funds in one
chart could share one. `entryColor()` in `src/app/tracker/lib/series-colors.ts` now colours by
position in the list every page loads (funds by `FUND_DISPLAY_ORDER`, wallets by id).

R3. Moves and zero-net entries read as $0.00 in the details dialog, and Edit on a move opened the
line editor. The dialog now leads with the card's figure (`eventFigure()` in
`src/app/tracker/lib/events.ts`), with the move's route and pending state under the description,
and Edit opens the Move form, keeping both lines' ids. A single line no longer repeats its
description in the breakdown.

R4. A wallet or fund filter showed multi-line events at their full amount. Cards now show only
the matching lines (`scopeToEntries()`); moves stay whole and the details dialog gets the whole
event. Min and max amount filters still compare the full amount; that is recorded as known debt
in `docs/CONTEXT.md`.

R5. The Move form opened with From and To on the same wallet and fund. To now starts on another
wallet, or another fund when there is one wallet.

R6. Moves and income default to not pending (owner decision).

R7. Entry defaults cached the fallback for 30 days when there was nothing to count, and counted
both legs of moves and splits. They now count single-line entries only and don't cache an empty
count.

R8. Cancel in the details editor kept the abandoned draft. Both dialogs now rebuild it.

R9. On a phone, Transactions started its list at y=390 of 844. Per page moved under the list and
phones keep only the bottom pager; the list starts at 276.

R10. Closing the shares dialog kept the draft, and the Setup summary showed the unsaved split as
if saved. The summary shows the saved split; the "Unsaved changes" badge marks the draft.

R11. Analytics' Refresh was a full-width row on phones. It is an icon beside the heading, like
the other pages.

R12. The trend legend cut off long names. Names over 24 characters get an ellipsis in the
legend; the hover keeps the full name.

R13. The card's comment said "Three kinds of entry". Removed with R3.

R15. Analytics' Detail sizes came from the filtered response's date span, so a search could
change them after Apply, leave the control on a size the chart didn't draw, and turn Apply back
on. The route now returns `ledgerFirstAt` and `ledgerLastAt` across the whole ledger, and Detail
measures the span from those, so its sizes depend only on the Date range. Owner's pick of three
options; the others were following the chart after each load, and fixed sizes per Date range.

R14. From the load test: `requireUser()` called Clerk's `currentUser()` on every request, a
Backend API call that Clerk rate limits. At about 18 requests a second the SDK threw on the 429
and 514 of 862 posts answered 500. `requireUser()` now matches the session's Clerk id
(`auth()`, no network call) to a linked row first and only asks Clerk when no row is linked yet
(sign-up and email adoption). Median POST time fell from 326ms to 138ms.

## For phase 6 (copy)

These changed what the guide describes:

- Pending and cleared: moves and income now start cleared (R6).
- Moving money: Edit on a move opens the Move form (R3).
- Reading a transaction card: under a wallet or fund filter a card shows only the matching lines
  (R4).
- Analytics: moves, reversals and debts repaid in full are left out of income and spending (R1).

## Load test

A throwaway Python script (stdlib only, not committed) generated 1,931 events for the dev
account over 2025-01-01 to 2026-11-30: biweekly paychecks through income shares, rent, bills,
subscriptions, groceries, dining, coffee, gas, transit, card payments, ATM withdrawals, savings
transfers, fund top-ups, refunds, returns, group dinners and three-line Costco runs, with the
last 10 days and 1% of the rest pending. A page signed in as the dev account posted them to
`/api/transactions`, six at a time, in 63 seconds with no errors once R14 landed.

Results at that size, on the dev server against the Neon dev branch:

- Every API route answered in 80 to 400ms. All-time weekly Analytics returns 191KB.
- Overview, Transactions (98 pages at 20), Analytics and Setup all render normally.
- Clear all pending and its Undo worked on 39 entries in about 2 seconds.
- With 10 funds and 4 wallets the phone shares grid scrolls 2,090px. Left alone (owner decision).
- During cleanup, 4 of 1,931 DELETEs (four in flight at once) answered 500 and went through on
  retry. Not explained; the dev server's log, which would say why, wasn't available to the
  session.

The sim data was deleted afterwards and the dev account is back to its 15 transactions, wallets
ABCDEFG and Cash, funds Groceries, Rent and Savings, and shares Savings 35.5, Groceries 26,
Rent 38.5, all on ABCDEFG. The "SIM" and "QA" wallets and funds are soft-deleted.

If a session ever stops before cleanup: signed in as the dev account, DELETE
`/api/transactions/{id}` for each event id the run recorded from its POST responses, PUT
`/api/income-shares` back to the split the run recorded before it started, then DELETE the "SIM"
wallets and funds. Don't delete by id range: an entry made by hand after the run has a higher
id too.
