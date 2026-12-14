# Review of the income-shares branch

I would hold the release. Migration 0011 drops a column the deployed version
may still need. Both reviewers found that editing a description can change a
balance, Add income can save a different split than it previews, and Clear
pending can settle a paycheck with no line matching the selected wallet and fund.

The review covers all 157 commits and 90 changed files from `281733e` on `main`
through `a2eb0a6`, including the income work before the first audit. One reviewer
checked the [progress tracker](progress-tracker.md), [UI audit](ui-ux-audit.md),
[copy audit](copy-audit.md) and [follow-ups](review-followups.md) against the code.
The other reviewed the implementation without those documents or the commit
messages. The findings below combine both passes and follow-up checks. Source links
refer to the reviewed revision.

## Release and test precautions

### 1. The owner checklist leaves out a breaking migration

The [checklist](progress-tracker.md#L21-L31) names only [0012](../drizzle/0012_entry_defaults.sql).
[0011](../drizzle/0011_income_shares.sql#L13-L35) creates and fills `income_shares`,
then drops `funds.pull_percentage`. The new [income reader](../src/db/income-shares.ts#L17-L27)
needs the table. The version on `main` still selects the old column in Overview,
Funds, Analytics and Add income. Applying 0011 as written while that version serves
traffic breaks those queries. Applying only 0012 to the base schema leaves the new
version unable to load shares.

Verify which migrations production already has. The repository doesn't establish
that. If 0011 is pending, coordinate a maintenance window or postpone the column
drop until the old version retires. Prevent or reconcile old share edits during
the switch. Check that each ledger totals 100% and review the backfill choices.
It puts all shares in the oldest live wallet, rounds ordinary funds down to half
points and sends the remainder to Savings. For example, 33.3% becomes 33%.

### 2. The load-test cleanup instructions can delete unrelated entries

The [browser procedure](progress-tracker.md#L197-L209) records the current starting
state, then points to [cleanup instructions](review-followups.md#L104-L111) that
delete every dev-account event above ID 1133 and restore one old split. A later
manual entry also passes that test. Keep the IDs returned by each simulation run
and restore that run's starting shares. Test cleanup with an unrelated newer entry.

## High-priority findings from both reviews

### 3. Editing a move's description can clear one side

G3 and R3 work when both lines have the same status. In Transaction mode, record
a cleared $100 out of Checking and a pending $100 into Cash. Edit only the
description. The [move classifier](../src/app/tracker/lib/events.ts#L119-L138)
recognizes the pair. The [editor](../src/app/tracker/components/transaction-modal.tsx#L142-L182)
copies the outgoing status to both lines, so cleared Cash rises by $100. Reversing
the flags makes a cleared line pending again.

Open mixed-status pairs in the line editor or preserve both flags until the user
changes them. Test both directions and check the parent status and each line ID.

### 4. The income preview can show a different wallet from the saved posting

S1 promises that the preview matches the split. Open Add income with 100% going to
Bank. In another tab, change it to Cash. Save in the first tab. The
[modal](../src/app/tracker/components/income-modal.tsx#L143-L173) previews the
page's cached rows and sends only the amount, date, description and status.
The [route](../src/app/api/transactions/route.ts#L155-L177) reads the latest rows
under the lock and posts to Cash. An old tab that still sends a selected
`walletId` also gets no warning that the server ignores it.

Send the expected split or its revision. Compare it under the existing lock before
inserting anything. On mismatch, keep the draft and show the revised preview for
confirmation. Include old clients in the deployment check.

### 5. Editing old income can move cents between funds

The old route stored fractional cents. A $10.02 paycheck at 60/40 stored $6.012
and $4.008, displayed as $6.01 and $4.01. A description-only save now writes
$6.02 and $4.00. The total stays the same, but both fund balances change.
The [modal](../src/app/tracker/components/income-modal.tsx#L153-L185) always sends
the amount and [PATCH](../src/app/api/transactions/%5Bid%5D/route.ts#L190-L207)
always runs the new split.

Compare the submitted total in cents with the rounded sum of the saved postings.
When unchanged, preview the original postings and skip amount updates. Test
description, date and pending edits separately from an actual amount change.

### 6. Two filters can match different lines and clear the whole event

For R4, try a pending paycheck with $60 in Checking for Rent and $40 in Cash for
Food. Select Checking and Food. No posting matches both. The existing
[query](../src/app/api/transactions/event-filters.ts#L193-L209) checks each
condition separately. The new [card logic](../src/app/tracker/lib/events.ts#L176-L189)
falls back to the full $100, a behavior the [test](../src/tests/events.test.ts#L344-L347)
explicitly keeps. [Clear pending](../src/app/api/transactions/clear-pending/route.ts#L23-L52)
uses the same query and settles the paycheck.

Require a single matching posting for both filters in the list, count and clear
queries. Keep the agreed whole-move display. Test the crossed pair above and the
valid Checking and Rent pair, which should display $60 and open $100 in details.

## Other risks to ledger accuracy

These findings came from reading the write paths. The concurrent cases describe
possible orderings of requests. We didn't run them against a database.

| Priority and origin                 | What can happen                                                                                                                                                                                                                                                                                                                                           | Fix and regression check                                                                                                                                                                  |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High, independent review            | Two [bootstrap requests](../src/app/api/bootstrap/route.ts#L133-L195) for an existing unfinished account can both see no wallet, create distinct Bank IDs and each seed 100%. The composite key allows both rows. Income then fails the 100% check. The existing race also affects Savings.                                                               | Take the same per-user lock before reading and creating the defaults in one transaction. Run two initializations together and assert one Savings fund, one starter wallet and 100% total. |
| High, both reviews, inherited       | The [fund guard](../src/app/api/funds/route.ts#L194-L211) and [Setup](../src/app/tracker/setup/funds-card.tsx#L19-L26) allow deletion of a fund with no shares, $100 cleared and a pending $100 expense. Only the combined balance is zero. The wallet still shows $100 cleared. This contradicts the [guide](../src/app/how-to-use/guide.tsx#L541-L546). | Check both raw balances with `holdsMoney()` in the UI and API, as [wallets](../src/app/api/wallets/route.ts#L186-L208) do. Test both signs.                                               |
| High, both reviews, inherited       | G25 deliberately [keeps Delete available](ui-ux-audit.md#L215-L233). Retire a wallet after two cleared entries of +$100 and −$100 against one live fund. [Delete the expense](../src/app/api/transactions/%5Bid%5D/route.ts#L521-L547). The fund gains $100 while [Overview](../src/app/api/tracker/overview/route.ts#L18-L60) omits the retired wallet.  | Reject changes that leave a retired wallet or fund with a nonzero cleared or pending-inclusive balance. Include a filtered clear of just one of two offsetting pending entries.           |
| High, independent review, inherited | Ordinary [creates](../src/app/api/transactions/route.ts#L238-L285) and [edits](../src/app/api/transactions/%5Bid%5D/route.ts#L317-L362) check live IDs before the write transaction. Setup can retire an empty destination in between. A Move can then post into a hidden wallet.                                                                         | Check live references and write under the same lock as deletion. Race a move into an empty wallet against retiring it. Only one should succeed.                                           |
| Medium, independent review          | G42 [Undo](../src/app/api/transactions/mark-pending/route.ts#L16-L34) restores row IDs even if the event changed. Clear a single pending entry, turn it into a cleared split in another tab, then undo. Only the old ID, now the parent, becomes pending. Both postings stay cleared.                                                                     | Check the event revision and line membership before restoring it. Skip or reject a changed event as a unit and report the conflict.                                                       |

### Income validation

Two checks matter outside the normal editor flow.

- The [create](../src/app/api/transactions/route.ts#L155-L163) and
  [edit](../src/app/api/transactions/%5Bid%5D/route.ts#L105-L117) routes accept
  positive amounts below a cent. The new [split](../src/lib/income-shares.ts#L155-L165)
  turns $0.001 into all-zero postings. Require a finite amount that resolves to
  at least one cent. Individual lines can still be zero.
- [Historical share validation](../src/lib/income-shares.ts#L178-L191) excludes
  the largest share from its total check. It accepts both 80/80 and 20/10.
  Splitting $100 then gives $20/$80 and $90/$10 respectively. Validate the
  whole total with tolerance and reject negative shares. Preserve valid legacy
  fractions. These are synthetic examples. We have no evidence of malformed
  shares in a real ledger.

## Tracker items that still need work

### Transactions and Undo

- **G6 and G42, inherited.** Apply a broader Pending filter while a request fails.
  [Apply](../src/app/tracker/transactions/page.tsx#L453-L465) changes the filters
  before [refresh](../src/app/tracker/transactions/page.tsx#L365-L398) succeeds.
  The old cards and count remain, but [Clear](../src/app/tracker/transactions/page.tsx#L489-L507)
  uses the new filters. The confirmation can understate how many entries will
  clear. Commit filters, URL, rows and count together after success. Disable
  bulk actions while the result is uncertain.
- **G6.** Bookmark page 2 of 21 entries, then remove the last entry. On reload,
  the [API rejects the page](../src/app/api/transactions/route.ts#L64-L69).
  After the toast, the [empty state](../src/app/tracker/transactions/page.tsx#L675-L692)
  says "No transactions yet." Retry page 1 and correct the URL. Show a persistent
  retry state for other errors. The [URL parser](../src/app/tracker/lib/transactions-page-query.ts#L114-L145)
  also accepts impossible dates such as `2026-02-30` that the API rejects.
- **G42.** Clear a filtered list, reset the filters or navigate to Setup, then
  press Undo. The [global toast](../src/app/layout.tsx#L39) calls a
  [callback with the old filters](../src/app/tracker/transactions/page.tsx#L520-L526).
  Its [URL write](../src/app/tracker/transactions/page.tsx#L146-L155) can put the
  old search on Setup or leave new controls above old results. Refresh the
  mounted view with its current query.
- **R4.** [Direction](../src/app/api/transactions/event-filters.ts#L217-L221)
  still uses the event net. An $80 outflow from A and a $20 inflow to B net to
  −$60. Filtering B and Out shows a positive $20 card. Decide whether Direction
  should follow the visible lines. The recorded exception covers Minimum and
  Maximum only.

### Setup and onboarding

- **S2 and G16.** Close the shares dialog with a draft, then press
  [How to use](../src/app/tracker/onboarding/page.tsx#L80-L91) during onboarding.
  Switching steps unmounts the editor and loses the draft without asking.
  [Unsaved renames](../src/app/tracker/setup/entries-card.tsx#L59-L69) also stay
  outside the [shares-only guard](../src/app/tracker/setup/setup-editor.tsx#L109-L126).
  Preserve drafts across steps or ask before discarding either kind of edit.
- **G17 and C7.** Fail the first funds or wallets request. [Setup](../src/app/tracker/setup/setup-editor.tsx#L41-L61)
  ignores the failure result on [initial load](../src/app/tracker/setup/setup-editor.tsx#L91).
  The [card](../src/app/tracker/setup/entries-card.tsx#L218-L227) starts empty
  with Add enabled and Refresh hidden. Carry the initial failure into the card
  and wait for both lists before enabling the shares grid. A failed
  [onboarding bootstrap](../src/app/tracker/onboarding/page.tsx#L25-L53) leaves
  the loading skeleton indefinitely. Give that screen a retry action too.
- **S1 and S8.** The [desktop dialog](../src/components/ui/dialog.tsx#L61-L68)
  is fixed and centered. Only the [phone drawer](../src/app/tracker/components/responsive-modal.tsx#L100-L144)
  scrolls vertically. A tall grid or [income preview](../src/app/tracker/components/income-modal.tsx#L278-L303)
  can put Save outside the viewport. Cap the desktop height, scroll the body
  and verify the first row and footer are reachable with 30 pairs at 768px high.
- **G37 and R7.** [Entry defaults](../src/db/entry-defaults.ts#L53-L90) count
  future dates and can cache a fallback for 30 days when only deleted IDs have
  usage. Bound the history at today and check for live usage on each axis before
  caching. Counting wallets and funds separately follows the [design](ui-ux-audit.md#L280-L287).

### Smaller discrepancies

- **G18.** At a $1 maximum the [linear axis](../src/app/tracker/analytics/charts.tsx#L548-L575)
  labels both $0.50 and $1 as $1. Keep cents for fractional steps.
- **G26, inherited.** Select All time in Analytics and collapse Filters. The
  [counter](../src/app/tracker/analytics/lib/filters.ts#L72-L82) ignores empty
  date bounds, so it says "No filters applied" even though the default is Past
  6 months. Count the change from the default range even when both dates are empty.
- **S11.** [Income details](../src/app/tracker/components/income-modal.tsx#L64-L74)
  put deleted funds after Savings. Give Savings the final rank even in history.
- **R3 and R4.** The [guide](../src/app/how-to-use/guide.tsx#L485-L518) omits
  the [follow-up instructions](review-followups.md#L75-L83) about Edit opening
  Move. It also misses the exception that filtered moves stay whole.
- **Overspending.** The [guide](../src/app/how-to-use/guide.tsx#L532-L537)
  repeats the [audit's claim](copy-audit.md#L263-L265) that negative Savings
  means total spending exceeded receipts. Put $100 in Rent and spend $10 from
  empty Food. [Clamping](../src/lib/fund-balances.ts#L24-L40) leaves $90 overall
  and −$10 in Savings. Explain that the other funds' shortfalls exceeded Savings.

## What held up and what remains unverified

The tracker records 117 rows done and three skipped. The core split uses the
documented tie order, accepts zero-dollar lines and validates new shares in
half-point steps. Setup and onboarding share an editor. The summary keeps the
saved split visible while a draft is open. Moves and income start cleared, regular
transactions start pending, and Cancel rebuilds the edit draft. Analytics excludes
zero-net events from Money in and Money out and uses ledger-wide dates for Detail.
The linked-user lookup and signed-out JSON response match the final R14 and C11 decisions.

The skips and limits are explicit. G16 removed the C20 form. C25 keeps "Start your
ledger". Hidden series keep their count. The long phone grid, native date limits,
in-app Back and Forward, full-event amount filters and the roughly 65,000-row
Undo limit are recorded decisions or known limits. [G39](progress-tracker.md#L98)
fills gaps only if the range contains a posting. A quiet wallet with a $500
opening balance therefore [disappears](../src/app/api/analytics/route.ts#L412-L424)
when filtered alone. If Balance should show a flat line then, generate periods
from the selected bounds even when only an opening balance exists.

Typecheck, lint and all 83 tests in 10 files passed. In-memory checks reproduced
the mixed-status classification, old split rounding, crossed filters, direction
mismatch, date parsing, chart labels and Savings example. The other findings
come from code and history. No server, database, migration or browser session
was used for this review. The [recorded browser checks](progress-tracker.md#L216-L266)
predate the final middleware, phone Overview and local-date changes. Recheck
those three paths. The [first load test](review-followups.md#L100-L102) also
reported four unexplained DELETE failures. The later cleanup passed without retries.
