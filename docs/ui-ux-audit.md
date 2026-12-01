# UI/UX audit

Audit of the whole app as of `income-shares` at `1bfe9fd`, done on 2026-11-29. It covers the
income shares feature on this branch and general app UI/UX. Everything here ships together in one
branch and one PR.

## How this was done

First pass, read-only:

- Read every page and component under `src/app` and `src/components`.
- Ran `next dev` on port 3100 with `DEV_TESTING=true` against the database in `.env` (the
  isolated `income-shares` Neon branch), signed in as the test user.
- Walked Overview, Transactions, Analytics, Setup, the landing page, and the add, details and
  income dialogs at 1280px wide and at 390px (iPhone 12 Pro), in light and dark. Nothing was
  written.

Second pass, writing through the UI:

- Signed in through Clerk with the dev account, same isolated database.
- Created, edited, cleared and deleted entries labelled "AUDIT", created and deleted a wallet and a
  fund, and recorded an income to see a real split. All of it was deleted afterwards and balances
  match the starting figures. The soft-deleted "AUDIT temp" wallet and "AUDIT fund" rows remain in
  the database, hidden like any deleted entry.

Third pass, prototypes (see "Follow-up research"):

- Built the options for G2, G13, G25, S8, G37 and G40 in a throwaway copy of the app outside this
  repo, each behind a URL switch, and ran it on port 3101 against the same database.
- Seeded nine "AUDIT" entries through the API (transfers, fund moves, group repayments, a refund,
  and entries on a wallet and a fund that were then deleted), compared the variants at 1280px and
  390px, then deleted the entries. Balances match the starting figures. The soft-deleted "AUDIT old
  wallet" and "AUDIT old fund" rows remain.
- Nothing in this repo changed apart from this document.

Every finding was seen in the running app unless it says "from code".

## Decisions

- Opening balances are a relic and won't be built. G3 no longer mentions them.
- New transactions and income stay pending by default (was G10). G37 covers the default wallet and
  fund only.
- The transaction editor shows one description box for a single line. With two or more lines it
  shows one box for the transaction plus one per line (G5).
- Filters go in the URL if the cost stays reasonable (G6). The estimate below is about half a day.
- Cash flow keeps its log scale. A linear option is welcome if it fits without clutter (G18).
- New entries default to the wallet and fund used most, cached on `users` and recomputed when the
  cache is a month old (G37). No setting to pick one.
- The recommendations under "Follow-up research" for G2, G13, G25, S8 and G40 are accepted.
- Everything ships in one branch and one PR.
- All wording, including the How to use page, is in `docs/copy-audit.md` and is done by a
  different implementer after this document lands. See "Copy" below.

## Scoring

Each finding gets two scores out of 10.

- Ease. 10 is a copy or one-line change. 7 to 9 is one component, under an hour. 4 to 6 touches a
  few files or adds a small UI piece. 1 to 3 changes data flow, the API, or several pages.
- Impact. 10 prevents data loss or fixes something every session hits. 7 to 9 makes a daily flow
  noticeably better. 4 to 6 is a clear win in one flow. 1 to 3 is polish.

The table is sorted by ease × impact. `S` items belong to the income shares feature, `G` items are
general. IDs from the first draft are kept; new findings are S11, and G35 onwards. G22, G29 and
G33 were wording only and moved to the copy audit.

## Summary

| ID  | Finding                                                         | Area          | Ease | Impact | E×I |
| --- | --------------------------------------------------------------- | ------------- | ---: | -----: | --: |
| G1  | Details dialog opens with focus on Delete                       | Safety        |    9 |      7 |  63 |
| G8  | Filter panels open by default and push the list down            | Transactions  |   10 |      5 |  50 |
| G2  | Zero-net entries read as $0.00                                  | Reading       |    7 |      7 |  49 |
| S1  | Add income shows no preview of the split                        | Income shares |    6 |      8 |  48 |
| G4  | Enter does not save in any dialog                               | Entry         |    8 |      6 |  48 |
| S5  | "% left" sits below the grid, far from Confirm                  | Income shares |    9 |      5 |  45 |
| G9  | Phone header stacks three buttons and duplicates the FAB        | Mobile        |    9 |      5 |  45 |
| G13 | Deleted wallets and funds are unmarked in history               | Safety        |    9 |      5 |  45 |
| G6  | Transaction filters are not in the URL                          | Transactions  |    6 |      7 |  42 |
| G7  | Overview wallet and fund rows lead nowhere                      | Overview      |    7 |      6 |  42 |
| G5  | Editor shows two description boxes for one line and drops one   | Entry         |    5 |      8 |  40 |
| G11 | Amount sits on the meta line; fund name truncates on phones     | Reading       |    8 |      5 |  40 |
| G36 | Overview wallet order is undefined, so the default wallet flips | Entry         |   10 |      4 |  40 |
| S2  | Unsaved Setup drafts vanish on navigation                       | Income shares |    6 |      6 |  36 |
| S3  | Shares have no % unit anywhere                                  | Income shares |    9 |      4 |  36 |
| S8  | Adding a fund takes two saves; move shares into a dialog        | Income shares |    6 |      6 |  36 |
| S9  | Finish setup disables with no reason                            | Income shares |    9 |      4 |  36 |
| G12 | Pending is shown only as italics                                | Reading       |    9 |      4 |  36 |
| G15 | Add income: half-width amount, focus on date, unlabeled switch  | Entry         |    9 |      4 |  36 |
| G35 | Signing in lands on the marketing page                          | Chrome        |    9 |      4 |  36 |
| G39 | Analytics drops empty periods, so time gaps collapse            | Analytics     |    6 |      6 |  36 |
| S4  | Fund and wallet colors collide and shift                        | Income shares |    8 |      4 |  32 |
| G3  | No direct way to move money between wallets or funds            | Entry         |    4 |      8 |  32 |
| G14 | Overspent fund shows $0.00 but "still holds money"              | Safety        |    8 |      4 |  32 |
| G25 | Entries on a deleted wallet or fund fail on edit; lock them     | Safety        |    8 |      4 |  32 |
| G43 | Trend charts silently drop every series after the sixth         | Analytics     |    7 |      4 |  28 |
| S7  | Phone grid cuts wallet names at 96px                            | Income shares |    9 |      3 |  27 |
| G17 | Six manual Refresh buttons                                      | Chrome        |    9 |      3 |  27 |
| G24 | Trend charts draw nothing for a single data point               | Analytics     |    9 |      3 |  27 |
| G37 | New entries default to the first wallet, not the one used most  | Entry         |    5 |      5 |  25 |
| G16 | Setup and onboarding use four editing models                    | Setup         |    4 |      6 |  24 |
| G20 | Dialog errors render at the top, away from Save                 | Entry         |    8 |      3 |  24 |
| G21 | Small touch targets and hover-only explanations                 | Mobile        |    8 |      3 |  24 |
| G23 | Analytics Detail control shows N/A and all-disabled states      | Analytics     |    8 |      3 |  24 |
| G40 | Trend charts draw unlabelled dotted lines; hide them by default | Analytics     |    8 |      3 |  24 |
| S6  | Locked cell reason is a `title` attribute only                  | Income shares |    7 |      3 |  21 |
| G18 | Cash flow doesn't say its axis is logarithmic                   | Analytics     |    7 |      3 |  21 |
| G19 | Details view shows disabled inputs instead of text              | Entry         |    7 |      3 |  21 |
| G28 | Income amounts aren't green; the token exists                   | Reading       |   10 |      2 |  20 |
| G30 | Funds card repeats itself in a faded "Previously saved" box     | Setup         |   10 |      2 |  20 |
| G31 | Spending stat is red at $0.00; Pending stat is unclear          | Analytics     |   10 |      2 |  20 |
| G41 | Savings changes color on the fund trend chart                   | Analytics     |   10 |      2 |  20 |
| G26 | Analytics and Transactions filters look and behave differently  | Analytics     |    6 |      3 |  18 |
| G27 | Every browser tab is titled "ibLedger"                          | Chrome        |    9 |      2 |  18 |
| S11 | Income breakdown lists Savings first                            | Income shares |    8 |      2 |  16 |
| G32 | Duplicate "Transactions" heading and card-in-card list          | Transactions  |    8 |      2 |  16 |
| G42 | Clear pending has no undo                                       | Transactions  |    5 |      3 |  15 |
| S10 | At 100% the whole grid is hatched                               | Income shares |    7 |      2 |  14 |
| G34 | Small leftovers: View all button, dead glow, Plotly legend tip  | Polish        |   10 |      1 |  10 |

The biggest wins regardless of effort are S1, G3, G5, G2 and G6.

## Shipping

One branch, one PR, one commit per finding. The branch is local only with no PR yet, so renaming it
for the wider scope costs nothing (for example `git branch -m ui-ux-omnibus`). It hasn't been
renamed yet.

A workable order:

1. Safety: G1, G13, G14, G25 (G13 and G25 share one helper, see Follow-up research).
2. Income shares: S1, S8 (dialog, which also settles S5), S3, S9, S4, S7, S2, S6, S11, S10.
3. Quick general wins (ease 8 and up): G8, G4, G9, G36, G11, G12, G15, G35, G24, G40, G28, G30,
   G31, G41, G27, G32, G34.
4. Entry flows: G5, then G3, then G2, G19, G20, then G37 (needs a migration applied before the
   push).
5. Larger pieces: G6 then G7, G16, G39, G43, G18, G17, G21, G23, G26, G42.
6. Copy, by a different implementer, once 1 to 5 have landed: `docs/copy-audit.md`.

## Copy

Every wording change lives in `docs/copy-audit.md`, including the How to use page. Whoever
implements this document doesn't write or reword copy:

- When a finding here adds or changes visible text (a label, a disabled reason, a toast, the
  "(deleted)" marker), use the exact string from the copy audit's "Text for UI/UX findings" table.
  If a string you need isn't there, use a plain placeholder and list it in the commit message.
- Leave every other string as it is.
- Don't edit `src/app/how-to-use/guide.tsx`. The guide updates these findings need are listed in
  the copy audit.

---

## Follow-up research

Options for six findings, with what the prototypes showed. Each has a recommendation; the scores in
the summary table assume the recommended option.

### G2. How to show entries that net to zero

Lines that net to zero aren't always transfers. The prototype seeded each shape below and ran a
shape-based classifier over it.

| Shape                                                                                 | Lines | What it is         | Classified as          |
| ------------------------------------------------------------------------------------- | ----: | ------------------ | ---------------------- |
| Out on wallet A, in on wallet B, same fund                                            |     2 | Wallet transfer    | Move "A → B"           |
| Out on fund X, in on fund Y, same wallet                                              |     2 | Fund reallocation  | Move "X → Y"           |
| Out on A·X, in on B·Y                                                                 |     2 | Move across both   | Move "A·X → B·Y"       |
| Out and in on the same wallet and fund                                                |     2 | Refund or reversal | Nets to zero           |
| Out 30, in 10 ×3 (repaid into the same or another wallet)                             |     4 | Group expense      | Nets to zero           |
| Out 30 on wallet A, in 30 on wallet B, same fund (one friend repays it all into Cash) |     2 | Group expense      | Move "A → B" (misread) |

Classification options:

- C1, by shape (recommended). Exactly two lines with opposite amounts that differ in wallet, fund
  or both is a move. Anything else that nets to zero is "nets to zero". No schema change. One known
  misread: a single full repayment into a different wallet reads as a transfer, which is still
  true about where the money went. This is the same rule Actual uses before it will turn a pair
  into a transfer: different accounts, exactly equal and opposite amounts.
- C2, stored kind. G3's Move form saves a `kind` on the event, and only those show as moves. It
  never misreads, but needs a migration, and moves entered through the line editor fall back to
  "nets to zero". YNAB and Actual both model transfers as their own linked type, which is this
  option.
- C3, no classification. Every zero-net entry gets the same treatment. Simplest, but it drops the
  "from → to" line, which is the useful part.

Display options for the "nets to zero" case, all prototyped:

- Pill: a "Nets to zero" pill beside a muted $0.00. Clearest wording, but the pill and the zero
  say the same thing, and it is the widest on a phone.
- ± gross (recommended): "±$30.00", the amount that went each way. Compact, keeps the size of the
  entry visible, and reads at a glance once seen. On a phone the "±" wrapped onto its own line next
  to the lock icon, so the amount needs `whitespace-nowrap`.
- Split: "$30.00 out · $30.00 in". The most explicit, but long and it crowds a phone row.

Moves show the moved amount in a neutral color, a left-right arrow icon, and "from → to" in the
meta line. For fund moves, put the wallet first ("ABCDEFG · Savings → Rent"); the prototype put it
last and it read backwards.

Recommendation: C1 with ± gross. Add C2 later if G3's Move form ships and misreads turn out to
matter.

### G13 and G25. Deleted wallets and funds in history

Both come from the same fact: past entries keep pointing at a wallet or fund that's been deleted.
The prototype detected this on the client by checking each line against the live wallet and fund
lists the pages already load (`deletedRefs` in `events.ts`), so it needed no API change.

Marker for the name (G13), all prototyped:

- "(deleted)" (recommended). Matches the button the user pressed and reads unambiguously.
- "(historic)". Softer, but vaguer: it reads like an old version of a live entry.
- Strikethrough. Reads as voided, and screen readers don't announce it.

Locking the entry (G25), prototyped:

- Lock (recommended): the details dialog swaps Edit for a dimmed Edit that gives the reason on
  hover, focus or tap (wording in the copy audit), using the existing
  `UnavailableActionButton`. Delete still works. The breakdown shows the "(deleted)" name. In the
  list, a small lock icon sits by the amount.
- Muted card: the whole row at 60% opacity plus the lock. A strong signal, but it reads as "this
  doesn't count anymore", and the entry still counts toward every balance.
- Partial edit: keep lines frozen but allow date, description and pending. Most useful, but the
  server would have to accept unchanged references to deleted entries. Worth it only if typo fixes
  on old entries come up.

Income entries need the lock too: the income edit path also refuses deleted wallets
(`src/app/api/transactions/[id]/route.ts`, the `liveWallets` check).

On a 390px screen the "(deleted)" suffix gets truncated off the meta line ("AUDIT old wallet
(del…"), but the lock icon sits outside the truncated text and survives. Keep both, and G11
(amount onto the description row) gives the meta line room for the suffix.

Recommendation: "(deleted)" plus the lock, with Delete still available.

### S8. Separating "edit funds and wallets" from "edit shares"

Prototyped A and B; C to E are sketches.

- A. Shares in a dialog (recommended). The card on Setup shows a read-only summary: one stacked
  bar in fund colors and a list of the non-zero pairs with their percentages. An Edit button opens
  the grid in a wide dialog with Revert and Save in the footer and the "% left" pill beside them.
  While the Funds card has unsaved changes, Edit is dimmed and gives the reason on hover or tap. In the prototype the page went quiet, the grid got the full dialog width (useful as
  wallets add columns), and the order of operations was enforced without any copy. It also settles
  S5, since the pill sits next to Save, and keeps S10's wall of hatching off the page. The cost is
  one extra click to change shares.
- B. Inline lock. The grid stays on the page and dims, with a reason in the card header, while
  funds have unsaved changes. Works, but leaves a large block on the page that can't
  be touched.
- C. Save fund names immediately (G16). A new fund lands in the grid at once. Removes the dirty
  state that causes the problem, but shares still need their own Save.
- D. Show unsaved funds in the grid as locked rows marked "New". The structure stays visible, but
  it's the most code and the rows can't do anything yet.
- E. Steps or tabs ("Wallets and funds", then "Income shares"). Clear order, but adds navigation to
  a page with three cards.

Recommendation: A now. C later as part of G16, which removes the blocked state entirely.

### G37. Choosing the default wallet and fund

Prior art splits two ways. Lunch Money and QuickBooks remember the last account used; Simplifi
learns the most frequently used one. I found no stored "default account" setting in any of them,
and Goodbudget users ask for one in its forums.

- A. Stored default, picked by the user. Nullable columns on `users` and a "Default:" select in
  the Wallets and Funds card headers (prototyped, along with a per-row star that was noisier).
- B. Last used, in localStorage. No schema, per device, can flip after a one-off entry.
- C. Most used, computed on the server.
- D. A, falling back to B when no default is set.

Decided: C, cached. The default is whichever wallet and fund the user has used most, stored on
`users` and recomputed when the stored value is a month old. Nothing to set, and it follows the user
across devices.

Design notes:

- Columns: nullable `default_wallet_id` (references `wallets.id`), `default_fund_id` (references
  `funds.id`) and `defaults_computed_at` (timestamp) on `users`. One migration, applied by hand
  before the push.
- Count: the user's own non-deleted postings with `income_pull IS NULL`, so income splits don't
  count, grouped by wallet and by fund. Restricting the count to the last 90 days keeps it on
  current habits and the query small; all-time is simpler. On a tie, the lowest id wins. With no
  postings, fall back to the first wallet and the first non-savings fund, as today.
- Refresh on read: one helper returns the cached pair, and recomputes and stores it when
  `defaults_computed_at` is empty or older than 30 days, or when either cached id is no longer a
  live wallet or fund. That last check covers deletes without touching the delete routes.
- Delivery: return `{ walletId, fundId }` from the overview route and from the lists the
  Transactions page loads, and have the editor use them instead of `wallets[0]`.
- Scope: Add transaction and the "from" side of G3's Move form. Income splits by shares and needs
  no default.

Fix G36 first: until then the fallback picks `wallets[0]` from an unordered Overview list.

### G40. The dotted average lines

The lines are rolling averages, one per series, with `showlegend: false`. The chart caps at six
series (G43), so per-series legend entries would mean up to twelve.

- A. One shared "Average" legend entry, prototyped. Adds a single item however many series there
  are, and clicking it hides every average line in that chart. The chart stays busy, and because a
  trace can only belong to one legend group, clicking a fund's name now hides its line but leaves
  its average behind.
- B. An "Average" toggle beside the View control, off by default (recommended), prototyped. The
  charts are clean by default, one control covers both charts, and averages are one click away.
- C. Remove the averages.
- D. A legend entry per series. Rejected: it doubles the legend.

Two more reasons for B: until G39 fills empty periods, the averages run over buckets that aren't
adjacent and come out wrong, and off by default hides that. Separately, Plotly pops a "Double-click
on legend to isolate one trace" tip on the first legend click; `showTips: false` in the plot config
removes it (G34).

Recommendation: B.

---

## Income shares (this branch)

### S1. Add income shows no preview of the split

Ease 6 · Impact 8

The point of the feature is that a paycheck splits itself across fund and wallet pairs, but Add
income is just date, description, amount and pending
(`src/app/tracker/components/income-modal.tsx:134`). You find out where the money went only after
saving and reopening the entry. Seen in the second pass: $100.01 split into $35.50 / $26.00 /
$38.51, and none of it was visible until the entry was opened. Editing an income amount re-splits
it with the same blind spot.

Fix: load `/api/income-shares` when the modal opens and run `splitIncome()` from
`src/lib/income-shares.ts:157` on the typed amount. Render the result as fund · wallet → amount
rows under the amount field, the same rows the details breakdown already shows. For an edit, feed
it the existing postings' `incomePull` values. The function is pure and tested, so the preview and
the saved split cannot disagree.

### S2. Unsaved Setup drafts vanish on navigation

Ease 6 · Impact 6

Seen: I lowered one cell from 20 to 10 ("Unsaved changes" badge showing), clicked Analytics in the
nav, came back, and the draft was gone with no prompt. The Funds card draft behaves the same.
Shares are fiddly to set, so losing them stings.

Fix: when a card goes dirty, set `window.onbeforeunload`, and clear it on save or revert. For
in-app nav, keep a module-level dirty flag (the same subscribe/get shape as
`src/app/tracker/lib/bootstrap.ts`) and have the AppShell links ask before leaving. No effect hook
needed.

### S3. Shares have no % unit anywhere

Ease 9 · Impact 4

Cells, fund totals and wallet totals read "20", "25", "92", "100". Only the pill says "% left". A
new user can read the grid as dollars. Add a `%` suffix to the totals and a muted `%` after each
cell input.

### S4. Fund and wallet colors collide and shift

Ease 8 · Impact 4

Funds and wallets both color from `seriesColorForKey(id)`, a hash of the id into 14 colors, so a
fund and a wallet can land on the same color. In the test ledger the Spending fund and the Another
One wallet are both yellow, and in the grid a yellow Spending bar sits under a yellow "Another One"
column header. Bars are colored by fund, so the wallet swatch adds nothing there.

Second pass: a fund added on Setup changed color when saved, magenta before and indigo after.
Unsaved rows are keyed by `crypto.randomUUID()` (`src/app/tracker/setup/funds-card.tsx:118`) and
saved rows by id, so the hash changes.

Fix: drop wallet swatches from the grid headers and margins
(`src/app/tracker/components/income-shares-grid.tsx:163`), or give wallets a neutral swatch on
Setup too (`src/app/tracker/setup/wallets-card.tsx:135`). Give unsaved funds a neutral swatch
until they have an id.

### S5. "% left" sits below the grid, far from Confirm

Ease 9 · Impact 5

At 1280×900 the pill rendered at y≈909, below the fold, while Confirm in the card header went
disabled with no reason. Move the pill into the header beside Confirm, so the button and the reason
it's disabled sit together (`income-shares-grid.tsx:284`, `income-shares-card.tsx:109`).

### S6. Locked cell reason is a `title` attribute only

Ease 7 · Impact 3

"Lower another cell first" lives in `title` (`income-shares-grid.tsx:193` and `:244`). Touch users
never see it, and mouse users get it after the browser's hover delay. Tapping a locked track does
nothing. Reuse the tap-to-toast pattern from `UnavailableActionButton` so a tap on a locked cell
says why.

### S7. Phone grid cuts wallet names at 96px

Ease 9 · Impact 3

"Bank Worlderw" renders as "Bank World…" on a 390px screen (`income-shares-grid.tsx:195`, `w-24`).
The slider has room to give. Let the label take what it needs up to about 40% of the row.

### S8. Adding a fund takes two saves; move shares into a dialog

Ease 6 · Impact 6

Seen in the second pass: a new fund stays out of the grid until the Funds card is confirmed,
because the grid reads saved funds. Adding a fund that should get income is: Add fund, Confirm,
lower some cells, raise the new one, Confirm again. Deleting a fund with a share runs the same
dance backwards. The page has three separate Confirm buttons, and nothing says which one comes
first.

Fix: show shares as a read-only summary on Setup and edit them in a dialog, with Edit blocked
("Save fund changes first") while funds have unsaved changes. Prototyped; the options are compared
under "Follow-up research". G16 later removes the blocked state.

### S9. Finish setup disables with no reason

Ease 9 · Impact 4

Onboarding's Finish setup goes disabled whenever shares aren't at 100
(`src/app/tracker/onboarding/page.tsx:431`). `BRING_TO_HUNDRED_REASON` already exists in the same
file. Wrap the button the way `UnavailableActionButton` does so hover and tap both give the reason.

### S10. At 100% the whole grid is hatched

Ease 7 · Impact 2

Shares always total 100, so in the normal state every track shows its fill followed by a hatched
remainder. The grid reads as a wall of stripes, and the hatch stops carrying information because
it's everywhere. A lighter hatch, or showing it only on the focused or dragged cell, would keep the
signal without the noise.

### S11. Income breakdown lists Savings first

Ease 8 · Impact 2

Seen in the second pass: the income details breakdown read Savings, Groceries, Rent. CONTEXT.md
says Savings sorts last in every list. Children come back ordered by transaction id
(`src/app/api/tracker/overview/route.ts:133`), which follows share row order, and Savings has the
lowest fund id. Sort the breakdown rows by `FUND_DISPLAY_ORDER`, or sort them client side with
Savings last.

---

## General: safety and correctness

### G1. Details dialog opens with focus on Delete

Ease 9 · Impact 7

Date and description are disabled in view mode (`transaction-modal.tsx:773` and `:783`), so Radix
focuses the first enabled control, which is Delete. Seen in the accessibility tree:
`button "Delete" [active]`. The confirm dialog then autofocuses its destructive button
(`confirm-dialog.tsx:67`, seen again on the wallet delete dialog in the second pass). Open an entry
on desktop, press Enter twice, and it's deleted. The phone drawer doesn't move focus to Delete, so
this is desktop only.

Fix: autofocus Edit in view mode, and in `useConfirm` focus Cancel when `destructive` is set.

### G13. Deleted wallets and funds are unmarked in history

Ease 9 · Impact 5

"This wallet and its history will be removed. You can't undo this."
(`src/app/tracker/setup/wallets-card.tsx:273`, `onboarding/page.tsx:284`). Delete is a soft delete.
Verified in the second pass: after deleting "AUDIT temp", its entry still listed "AUDIT temp" as the
wallet. The copy scares people off a safe action, and afterwards nothing in the history says the
wallet is gone. Funds behave the same.

Fix: the confirm text is in the copy audit. Mark deleted names in history as
"Name (deleted)" in the list meta line and the details breakdown. Prototyped, including the
"(historic)" and strikethrough alternatives; see "Follow-up research".

### G14. Overspent fund shows $0.00 but "still holds money"

Ease 8 · Impact 4

The Spending fund is overspent by $260. Setup shows its balance as $0.00 (clamped), and the delete
button's reason says "Still holds money (including pending). Move it out first."
(`funds-card.tsx:73`). The user sees zero and is told it isn't. When the raw balance is negative,
give a different reason (wording in the copy audit).

### G25. Entries on a deleted wallet or fund fail on edit; lock them

Ease 8 · Impact 4

Verified in the second pass. I gave a new wallet a net-zero entry, deleted the wallet, then opened
the entry and changed only its description. Both wallet selects rendered blank, and Save failed
with "One or more wallets not found" (`src/app/api/transactions/[id]/route.ts:347`). The only way
out is to reassign the lines to a live wallet, which rewrites history. Deleting the entry still
works. Wallets can only be deleted when empty, but their past transactions remain, so this hits
anyone who retires a wallet and later fixes an old typo.

Fix: lock these entries. In the details dialog, replace Edit with a dimmed Edit that gives the
reason (wording in the copy audit) and keep Delete. Show a small lock icon by
the amount in lists. Detection runs on the client against the wallet and fund lists the pages
already load, so no API change, and it covers income entries, whose edit path refuses deleted
wallets too. Prototyped; see "Follow-up research" for the muted-card and partial-edit alternatives.

---

## General: entering transactions

### G3. No direct way to move money between wallets or funds

Ease 4 · Impact 8

The guide says it outright: "There is no separate transfer screen." Moving money between wallets
means building a two-line transaction by hand, same fund, opposite directions, same amount. I built
one in the second pass: Add line, change both wallets, set the fund on both, flip one direction,
type the amount twice. Moving money between funds (topping up Vacation from Savings) is the same
trick with wallets swapped, and the guide doesn't cover it.

Fix: a "Move" mode in Add transaction with from (wallet, fund), to (wallet, fund), amount and date.
It builds the two lines and posts the same payload the editor sends, so no API change. One form
covers wallet transfers and fund reallocations. The guide update is in the copy audit.

### G4. Enter does not save in any dialog

Ease 8 · Impact 6

Seen: typed $10.00 into Add income, pressed Enter, the dialog stayed open and no request went out.
Same in the New wallet dialog in the second pass. The dialog bodies aren't forms
(`income-modal.tsx:134`, `transaction-modal.tsx:757`, the wallet and fund modals). On Setup, Enter
saves a wallet name but does nothing in a fund name. Wrap each dialog body in a `<form onSubmit>`
with the primary button as `type="submit"`.

### G5. Editor shows two description boxes for one line and drops one

Ease 5 · Impact 8

The dialog always opens the multi-line editor, so a single expense shows a transaction Description
and a line Description. Only one of them is kept. Verified in the second pass: I typed only in the
line's box and saved, and the entry listed as "(no description)". A single-line save stores only
the transaction description (`src/app/api/transactions/route.ts:283`). The same thing happens when
an edit collapses a multi-line entry to one line, because the server keeps only the top-level
description (`src/app/api/transactions/[id]/route.ts:363`). Editing an existing single-line entry
copies its description into the line box (`transaction-modal.tsx:86`), so it shows twice.

Decided: one description box for a single line. With two or more lines, one box for the whole
transaction plus one per line.

Notes for the implementation:

- Single line: the one box is the transaction description. Don't render the line description, and
  stop seeding it on edit (`transaction-modal.tsx:86`).
- Going from one line to two: keep the transaction description. The line boxes start empty.
- Going from two lines to one: if the transaction description is blank and the remaining line has
  text, move that text into the transaction description before saving. Otherwise it is lost.
- While in there: put the amount first and focus it, show Net total only with two or more lines,
  and hide the disabled trash icon on a lone line. Direction can be an Out/In toggle beside the
  amount instead of a select.

### G15. Add income: half-width amount, focus on date, unlabeled switch

Ease 9 · Impact 4

The amount sits alone in a two-column grid, so it's half width next to an empty column
(`income-modal.tsx:167`). Focus opens on the date, which is almost always today, rather than the
amount. The Pending switch has no accessible name; the accessibility tree reads `switch [checked]`
with no label (`income-modal.tsx:189`). Give the amount the full row, focus it on open, and tie the
"Pending" text to the switch. Add transaction should focus its amount too.

### G19. Details view shows disabled inputs instead of text

Ease 7 · Impact 3

The details dialog renders date and description as greyed, disabled inputs above the breakdown
table. It reads like a broken form. Render them as text in view mode and keep the inputs for edit.
This also removes the cause of G1.

### G20. Dialog errors render at the top, away from Save

Ease 8 · Impact 3

`{error && <div …>}` is the first thing in the body (`transaction-modal.tsx:759`,
`income-modal.tsx:136`). In the second pass the G25 error appeared at the top of the dialog while
the Save button was at the bottom. In the phone drawer with several lines, it lands off screen and
it looks like nothing happened. Put the error just above the footer, or scroll it into view.

### G36. Overview wallet order is undefined, so the default wallet flips

Ease 10 · Impact 4

Seen in the second pass: Overview listed Cash then ABCDEFG, Setup listed ABCDEFG then Cash. The
Overview wallet query has no `orderBy` (`src/app/api/tracker/overview/route.ts:41-59`), so the
order is whatever Postgres returns. Add transaction picks `wallets[0]`
(`transaction-modal.tsx:109`), so the same dialog defaulted to Cash on Overview and to ABCDEFG on
Transactions. Add `.orderBy(asc(wallets.id))`, matching the two queries fixed in `a62b218`.

### G37. New entries default to the first wallet, not the one used most

Ease 5 · Impact 5

Every entry in the dev ledger uses ABCDEFG, but Add transaction starts on the first wallet and the
first non-savings fund (`transaction-modal.tsx:109`). Each entry starts with re-picking the wallet.

Fix (decided): default to the wallet and fund used most, cached on `users` with a
`defaults_computed_at` timestamp and recomputed once the cache is a month old or points at a
deleted entry. Needs a migration applied before the push. Design notes under "Follow-up research".
Pending stays on by default as decided.

---

## General: reading the ledger

### G2. Zero-net entries read as $0.00

Ease 7 · Impact 7

`computeEventDisplayAmount` returns the wallet delta, or the fund delta when that's zero
(`src/app/tracker/lib/events.ts:21`). A transfer nets to zero on both. Verified with a real
transfer in the second pass: $5.00 from ABCDEFG to Cash on Savings listed as
"$0.00 · Multiple · Savings". The list hides the one number that matters. Transfers aren't the
only zero-net shape: refunds and group expenses repaid in full also net to zero, and they
shouldn't read as transfers.

Fix: classify by shape. Two opposite lines that differ in wallet, fund or both are a move: show the
moved amount in a neutral color, an arrow icon, and "from → to" in the meta line. Anything else that
nets to zero shows "±" and the amount that went each way, e.g. "±$30.00". Prototyped against six
real shapes; the table and the alternatives are under "Follow-up research".

### G7. Overview wallet and fund rows lead nowhere

Ease 7 (after G6) · Impact 6

The obvious next question after "Groceries is at $40" is "what did I spend it on", and the row
can't answer it. Make each wallet and fund row a link to Transactions filtered to it. Depends on
G6.

### G11. Amount sits on the meta line; fund name truncates on phones

Ease 8 · Impact 5

The card puts the amount on the small grey meta row and leaves the description row's right side
empty (`transaction-event-card.tsx`). On a 390px screen the meta line gets cut: "Feb 17, 2026 · Bank
Worlderw · Sp…". Move the amount to the description row, where it lines up with the primary text,
and the meta line gets the full width.

### G12. Pending is shown only as italics

Ease 9 · Impact 4

Pending entries get an italic description plus " · pending" at the end of the meta line
(`transaction-event-card.tsx:43`, `:82`). The meta text is the part that truncates (G11), and
italics are easy to miss. A small muted "Pending" pill or a clock icon by the amount reads at a
glance.

### G28. Income amounts aren't green; the token exists

Ease 10 · Impact 2

Outflows are red, everything else is plain. `--income` is defined in `globals.css` and used only by
the Analytics stat cards. Color `isIncomeLike` amounts with `text-income` on the card.

---

## General: Transactions page

### G6. Transaction filters are not in the URL

Ease 6 · Impact 7

Filters, page and page size live in component state. Reload, Back, or opening a transaction and
returning loses them, and there's no way to link to "pending in Checking". This also blocks G7.

Fix: read the filters from `useSearchParams` during render and write them with `router.replace`
on apply. `normalizeTransactionsFilters` and `appendTransactionFilterParams` already do the
serialization. To avoid adding an effect, render the page body with `key={searchParams.toString()}`
so a URL change remounts it and the existing mount fetch picks up the new params. Cost: one page,
about half a day including page and page size. While there, consider applying on change and
debouncing search, which removes the Apply/Applied buttons.

### G8. Filter panels open by default and push the list down

Ease 10 · Impact 5

On desktop both pages start with filters expanded (`transactions/page.tsx:178`,
`analytics/page.tsx:91`). On Transactions the first entry starts at y≈583 of an 800px window. Most
visits want the list. Start collapsed everywhere; the active-filter count on the toggle already
shows when something's applied. On phones the open panel is about 870px tall, which is worth a
bottom drawer later.

### G32. Duplicate "Transactions" heading and card-in-card list

Ease 8 · Impact 2

The page has an h1 "Transactions" and a card titled "Transactions" right under it
(`transactions/page.tsx:565`). The list is cards inside a card, which costs 32px of width on
phones. Drop the card title (the count can sit beside the h1) and render the list without the
outer card on small screens.

### G42. Clear pending has no undo

Ease 5 · Impact 3

Clearing works well: in the second pass, Search "AUDIT" plus Status Pending gave "Clear 3 pending",
and after confirming it switched Status back to All and kept the search. But a wrong filter clears
the wrong set, and putting entries back means editing them one by one. Have the endpoint return the
cleared ids and offer Undo on the success toast. Needs a small API addition to mark ids pending
again.

---

## General: mobile and chrome

### G9. Phone header stacks three buttons and duplicates the FAB

Ease 9 · Impact 5

At 390px, Refresh, Add transaction and Add income wrap onto two rows (96px), and the FAB in the
corner is a second Add transaction (`src/app/tracker/page.tsx:197` and `:200`, same on
Transactions). Hide the header's Add transaction below `sm`, and make Refresh icon-only or remove
it (G17). That gets the header to one row.

### G17. Six manual Refresh buttons

Ease 9 · Impact 3

Overview, Transactions, Analytics and all three Setup cards have a Refresh button. Every save
already reloads its data. Refresh earns a place only where data can change elsewhere. Drop them, or
keep one icon button per page.

### G21. Small touch targets and hover-only explanations

Ease 8 · Impact 3

The Pending switch in the phone line editor is 28×16px. The Overspent badge is 20px tall and its
explanation is a tooltip, which Radix never opens on touch (`src/app/tracker/page.tsx:63`). Pad the
switch's hit area to 44px, and give the badge the tap-to-toast behaviour `UnavailableActionButton`
already has.

### G27. Every browser tab is titled "ibLedger"

Ease 9 · Impact 2

Only the root layout sets a title (`src/app/layout.tsx:10`), so history and tabs all read
"ibLedger". Add a `title.template` and a small `layout.tsx` with metadata per tracker route (the
pages are client components and can't export it).

### G35. Signing in lands on the marketing page

Ease 9 · Impact 4

Seen in the second pass: Sign in went to Clerk with `redirect_url=/`, and after signing in I was
back on the landing page and had to click "Open your ledger". Every visit to the app from signed
out costs an extra click. Pass `forceRedirectUrl="/tracker"` (or `fallbackRedirectUrl`) to the
`SignInButton` and `SignUpButton` in `app-shell.tsx:175` and `:180` and in `src/app/page.tsx:77`
and `:82`. Clerk also logs that `afterSignOutUrl` on `UserButton` (`app-shell.tsx:196`) is
deprecated.

---

## General: Setup

### G16. Setup and onboarding use four editing models

Ease 4 · Impact 6

- Setup funds: draft rows, Add fund adds a row, one Confirm commits, Revert undoes. Delete removes
  the row from the draft with no confirmation. Enter in a name does nothing.
- Setup wallets: each name saves on its own with check and X buttons or Enter, New wallet opens a
  dialog, delete is immediate after a confirmation dialog.
- Setup income shares: draft plus Confirm.
- Onboarding: read-only rows with pencil buttons that open dialogs, and different delete copy
  ("Move it out and clear pending transactions first"). It stays reachable by URL after onboarding
  (deliberate, per `bootstrap.ts:91`), where it appears as a second "Set up your ledger" page with
  a Finish setup button.

The Funds and Wallets cards sit on top of each other and work differently, and even the add labels
differ ("Add fund" vs "New wallet"). Pick the wallet model for both (both APIs support PATCH), then
have onboarding render the same three cards as Setup. That deletes `FundModal` and most of the
onboarding page, and fixes most of S8.

### G30. Funds card repeats itself in a faded "Previously saved" box

Ease 10 · Impact 2

While the Funds draft is dirty, a dashed box at 50% opacity lists every saved fund and balance
again under the table (`funds-card.tsx:339`). Revert covers the need. Remove the box.

---

## General: Analytics

### G18. Cash flow doesn't say its axis is logarithmic

Ease 7 · Impact 3

Decided: keep the log scale. Cash flow plots on a symmetric log scale (`charts.tsx:56`, `:467`).
Ticks read $0, $50, $250, $1.0k, $2.5k at near-equal spacing, so a $3,000 paycheck week looks about
twice a $42 grocery week, and nothing on the chart says the axis isn't linear.

Option, if it stays uncluttered: a small Log | Linear toggle in the Cash flow card header, beside
the expand icon, reusing the segmented control the trend charts already use for Net change |
Balance. The toggle labels the scale, which covers the main complaint, and Linear only needs the
plot to skip `symlogAmount` and use default ticks. If a toggle feels like too much, the y-axis title
"log scale" alone fixes the misreading.

### G23. Analytics Detail control shows N/A and all-disabled states

Ease 8 · Impact 3

The Detail segmented control always has three slots. For many ranges one is "N/A"
(`granularity.ts:26`), and with sparse data all three are disabled while one is still "pressed". A
control with nothing to click is noise. Render only the options the range offers, and hide the
control when there's only one.

### G24. Trend charts draw nothing for a single data point

Ease 9 · Impact 3

With one bucket in range, the wallet and fund trend charts show axes and a legend but no line,
because the traces are `mode: "lines"` (`charts.tsx:655`, `:673`). Use `"lines+markers"`, or switch
to markers when a series has fewer than three points.

### G26. Analytics and Transactions filters look and behave differently

Ease 6 · Impact 3

Transactions puts filters in a bordered panel inside the list card, with a labelled "Filters"
toggle. Analytics gives them their own card with an icon-only toggle and prints "No filters
applied" twice (card description and footer). Same controls, same Apply model, two layouts. Share
one filter panel component.

### G31. Spending stat is red at $0.00; Pending stat is unclear

Ease 10 · Impact 2

The Spending card is always `tone="spending"` (`analytics/page.tsx:463`), so "$0.00" shows in red.
Use the neutral tone at zero. The Pending card's number has no obvious meaning next to Net, Income
and Spending (it read "($1.00)" in the second pass). Drop it.

### G39. Analytics drops empty periods, so time gaps collapse

Ease 6 · Impact 6

Seen in the second pass with weekly buckets over six months: the bars read Jun 1, Jul 6, Jul 20,
Jul 27, Aug 3, Aug 10, Aug 17, Nov 23, evenly spaced. Three silent months between Aug 17 and Nov 23
look like one week, and quiet weeks in July vanish. The route only emits periods that have rows
(`src/app/api/analytics/route.ts:396`), and the chart plots their labels as categories
(`charts.tsx:585`). The trend charts inherit the same gaps, and their rolling averages average over
buckets that aren't adjacent.

Fix: fill every period in the range in the route, with zero totals for cash flow and the previous
balance carried forward for the trends.

### G40. Trend charts draw unlabelled dotted lines; hide them by default

Ease 8 · Impact 3

Each trend series gets a dotted twin, a rolling average with `showlegend: false`
(`charts.tsx:656-665`). Neither the legend nor the guide says what the dotted lines are, and in the
second pass they read as a second, mystery series.

Fix: turn the averages off by default and add an "Average" toggle beside the Net change | Balance
control. Prototyped against a single shared "Average" legend entry; the comparison is under
"Follow-up research". The guide line is in the copy audit.

### G43. Trend charts silently drop every series after the sixth

Ease 7 · Impact 4 · from code

`trendPlot` keeps only the first six series with data (`charts.tsx:634`, `.slice(0, 6)`). Someone
with eight funds never sees two of them on the fund trend chart, and nothing says so. Either sort
by size and say how many were left out ("+2 more" after the legend), or plot them all and rely on
legend clicks to thin the chart.

### G41. Savings changes color on the fund trend chart

Ease 10 · Impact 2

Savings is a hatched slate swatch on Setup, in the grid and in the guide, but an ordinary palette
color on the fund trend chart (indigo for the dev account). The chart calls `seriesColor` without
`isSavings` (`charts.tsx:644`). Pass `item.isSavings` the way the grid does.

---

## General: polish

### G34. Small leftovers

Ease 10 · Impact 1

- "View all" on Overview is a button calling `router.push` (`src/app/tracker/page.tsx:338`), so it
  can't be middle-clicked or opened in a new tab. Make it a `Link`.
- The landing page's radial glow (`src/app/page.tsx:115`) never shows. It sits at `-z-10` behind
  the AppShell's opaque background, and its `/22` alpha is dropped in the computed style. Delete it.
- Plotly pops "Double-click on legend to isolate one trace" on the first legend click. Set
  `showTips: false` in `PLOT_CONFIG` (`charts.tsx:314`).

---

## Checked and fine

- Dark mode: contrast, the destructive and income colors, and the drawer all hold up.
- `ClearedWithPending` reads well once you know the bracket convention, and the guide explains it.
- The amount input is solid: caret pinned, empty state handled, cents-first everywhere.
- Income splits to the cent as documented, with the extra cent on the largest share.
- Filtered Clear pending clears exactly the filtered set and resets Status afterwards.
- Deleting an entry that points at a deleted wallet works, even though editing it doesn't (G25).
- `UnavailableActionButton` (reason on hover, focus and tap) is the right pattern. Several findings
  above just ask for it in more places.
- Empty states are terse and give the one useful action ("Clear filters", "Add transaction").
- Duplicate API calls on Analytics in dev are React Strict Mode double-invoking effects, not a
  production issue.
