# Claude walkthrough of a returning user's ledger

Claude Sonnet 5.5 tested `income-shares` at `1597eef` using only the in-app
guide for product context. The reviewer used one incognito tab at 1280 × 800
and the iPhone 12 Pro preset at 390 × 844, in the Los Angeles time zone.
The app API supplied the test history, independent checks and cleanup.
The reviewer exercised the workflows through the UI.

**The ledger reconciled.** The reviewer rated the findings below low priority.
The most confusing result was a positive Net beside much larger Money out
than Money in for a single fund.

## What a returning user saw

### A fund's Net includes transfers

Open Analytics, choose All time, filter to Travel and apply.

| Measure    |     Result |
| ---------- | ---------: |
| Money in   |     $15.00 |
| Money out  |  $1,100.74 |
| Difference | −$1,085.74 |
| Net shown  | +$1,339.26 |

The $2,425 difference is consistent with net transfers into Travel. A follow-up
[code check](../src/app/api/analytics/route.ts#L107-L127) confirms that Net
includes the selected side of a move while both flow totals exclude moves.
Across the whole ledger the two sides cancel. The reviewer expected the three
figures to reconcile the same way with a fund selected. The guide could
explain what changes when only one side of a move is in view.

### Balance and pending amounts take some interpretation

- In early 2025, rent payments preceded income. Analytics → Fund trend →
  Balance showed Rent below zero. Overview would show Rent at zero and charge
  the shortfall to Savings. The [mobile stress test](claude-new-ledger-stress.md)
  independently observed the same difference and traces the two calculations.
- Analytics included pending activity by default. Overview separated it from
  the cleared figure. The numbers agreed once the reviewer included pending
  amounts. The reviewer expected the distinction to be clearer.

### Filters and Undo

- After choosing All time, Monthly and a fund, navigating away and back reset
  Analytics to Past 6 months and all funds. Transactions kept its filters in
  the URL. The reviewer expected the same behavior on both pages.
- Choosing Status or Type left the old Transactions list in place until Apply
  or Enter in Search. The reviewer initially missed the Apply button.
- With Pending and a Utilities search selected, clearing one event reset Status
  to All. Undo restored the pending event and totals. The URL kept only
  `?search=Utilities`. The reviewer expected the prior filtered view back too.
  The [clear handler](../src/app/tracker/transactions/page.tsx#L509-L526) resets
  Status deliberately and reloads that same view after Undo.
- One attempt to click Undo timed out after 15 seconds. The toast was already
  gone. A prompt click worked. The timeout doesn't measure the toast lifetime.

### Smaller usability issues

- On the phone, the floating plus button covered part of the pending figure
  in the last visible Funds row at one scroll position. The screenshot showed
  the overlap near the −$428.95 figure. The page itself fit the viewport.
- The income-share total and Save state didn't update while a number was
  being typed. They updated on Enter or when focus left the cell.
- The development console warned about a missing description or
  `aria-describedby` on `DialogContent`. The reviewer didn't isolate a
  particular dialog or verify the effect with a screen reader.

## History and checks

User 4 started with 15 events, two wallets, three funds and no pending entries.
The reviewer added Travel and Card through Setup and seeded 266 events through
the API. Further UI entries and API checks extended the sample. The data ran
from January 2025 through December 13, 2026. It included 30 income events,
bills, groceries, split dinners, wallet and fund moves, refunds, trips and
nine pending events, two dating back to September.

| Workflow               | Result                                                                                                                                                                                                                              |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entry and editing      | Expenses started pending. Two income previews summed to $3,333.33 and $1,000.01. Editing a split from $45 to $62 kept its ID and supported mixed pending flags. Details, Cancel and Delete worked.                                  |
| Moves and shares       | Both wallet and fund moves worked. Identical endpoints were rejected. Enter assigned the remaining share to an empty cell. New income used the updated split.                                                                       |
| Clearing pending items | The filtered clear of one event and Overview clear of eight each required confirmation. Undo restored the pending counts and totals.                                                                                                |
| Overspending           | A $2,000 Travel expense left a $610.74 deficit. Overview showed Travel at zero and reduced Savings by $610.74. The adjustment preserved the total.                                                                                  |
| Navigation and search  | Travel returned 14 events and the Cash coffee search returned 24. Income matched 42 events. The $100 to $150 range matched 46. Page 15 had seven items, reaching January 1, 2025.                                                   |
| Reconciliation         | The three wallets and four funds each summed to the Overview total. Pending changes matched the independent tally. All-time Money in of $112,031.90 less $42,016.70 out gave $70,015.20 net.                                        |
| Chart ranges           | Past 6 months and Past 7 days reconciled. The first weekly label was Monday, June 8, while the totals correctly started June 13. Past 7 days showed daily bars for December 7 to 13. Monthly, Linear, Average and Balance rendered. |
| Phone                  | Overview, Transactions, Analytics, Setup and the Add dialog fit without horizontal scrolling. Save remained visible in the bottom sheet. The checked tap targets measured at least 40 pixels.                                       |

The landing date matched the local date. Sign-in and How to use worked.
The returning account skipped onboarding. The reviewer didn't test the theme,
other page sizes, combined fund and wallet selections, or the figures for
Past month, Past 3 months, Past year and Year to date. Most checks used
page text and element measurements because the snapshots were large.

## Cleanup and verification limits

The reviewer signed in with User 4's assigned username but checked the account
menu only after writing test data. That missed the requested pre-write identity
check. The reviewer confirmed the account at the end and compared all 15
original IDs, descriptions, dates, amounts and pending flags with the baseline.

The creation tally says 273 test events. The cleanup tally says 273 removed
through the API plus one through the UI. Those counts differ by one. The
final comparison is the stronger evidence for cleanup. Only the original 15
events remained, with no pending items. The two test entries in Setup were
removed. Balances, income shares and entry defaults matched the starting values.

The reviewer signed out, confirmed an API 401, cleared session storage and closed
the tab. IDs advanced. The app retains soft-deleted rows, and the reviewer
didn't compare update timestamps.
