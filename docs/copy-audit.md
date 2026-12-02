# Copy audit

Every wording change in the app, including the landing page and the How to use page. This is the
companion to `docs/ui-ux-audit.md` and ships in the same branch and PR.

## Who does this, and when

- A different implementer from the UI/UX audit's. The UI/UX implementer doesn't reword anything.
  They only take strings from "Text for UI/UX findings" below.
- Start once the UI/UX work has landed. Several items here rewrite text in files that work
  touches, and the guide section describes features it adds (G2, G3, G5, G12, G13, G25, G37, G40).
- One commit per ID. The guide is one commit per guide section.
- Line numbers are from `1bfe9fd`. The UI/UX work will shift them, so find each string by its text.
- Verify with `bun run typecheck && bun run lint && bun run test`. No test asserts on any of these
  strings today.

## How this was done

Two passes over every user-facing string, done separately: mine, and a subagent briefed as a
pragmatic programmer who also writes. Then I merged them. We agreed on most of it. Where we
differed:

- Disabled-control reasons. The subagent added an instruction to each ("Move money in or out
  first"). I kept the fact and dropped the instruction. The reason sits on a dimmed button, the fact
  says what to fix, and the guide says how. "...first" is also the phrasing that reads as filler.
- "Lower another cell first". The subagent would leave it. I changed it to a fact for the same
  reason.
- Server errors. The subagent rewrote about 20 route strings. One change in `api.ts` covers them
  all (C6).
- The subagent caught three things I missed. Analytics "Income" and "Spending" count transfers
  (C2), "Out of date" really means a load failed (C7), and "Last week" is a rolling 7 days (C9).
- Dropped from its list because a UI/UX finding already removes or rebuilds the text: the
  deleted-wallet API error (G25), the income Pending switch label (G15), the Detail reasons in
  `granularity.ts` (G23), "Previously saved" (G30), the onboarding Savings column (G16) and the
  duplicate Transactions heading (G32).

## Terms

Use these everywhere, in the app and the guide.

| Use                               | Not                                        |
| --------------------------------- | ------------------------------------------ |
| Add (Add wallet, Add fund)        | New (New wallet, New fund)                 |
| Save                              | Confirm, Save changes (as a commit button) |
| clear, cleared                    | settle, settled, fold into, real balance   |
| Reset (filters)                   | Clear filters                              |
| transaction                       | entry, event                               |
| income shares (lowercase in text) | Income shares mid-sentence                 |
| can't                             | cannot                                     |
| Couldn't ... (failure toasts)     | Failed to ...                              |
| $0.00                             | $0, zero (for balances)                    |
| Money in, Money out (Analytics)   | Income, Spending (refunds count as in)     |

## Text for UI/UX findings

The UI/UX implementer uses these exactly. Nothing else in this doc is theirs.

| Finding | Where                                           | Text                                                                                      |
| ------- | ----------------------------------------------- | ----------------------------------------------------------------------------------------- |
| G2      | Amount on a zero-net entry                      | `±$30.00`                                                                                 |
| G2      | Meta line on a move                             | `Checking → Cash`, and wallet first for fund moves: `Checking · Rent → Savings`           |
| G2      | Arrow icon aria-label                           | `Move`                                                                                    |
| G3      | Mode switch in Add transaction                  | `Transaction` / `Move`                                                                    |
| G3      | Move fields                                     | `From`, `To`, `Amount`, `Date`, `Description`                                             |
| G5      | Single-line description placeholder             | `e.g. Grocery run` (unchanged)                                                            |
| G5      | Per-line description placeholder                | `Optional`                                                                                |
| G12     | Pending pill                                    | `Pending`                                                                                 |
| G13     | Suffix on a deleted name                        | `(deleted)`                                                                               |
| G13     | Wallet and fund delete confirm body             | `Its past transactions stay. You can't undo this.`                                        |
| G14     | Fund delete reason, raw balance < 0             | `Overspent by {amount}`                                                                   |
| G16     | Create buttons and dialog titles                | `Add wallet`, `Add fund`                                                                  |
| G18     | Cash flow scale toggle                          | `Log` / `Linear`                                                                          |
| G25     | Dimmed Edit, label and reason                   | `Can't edit` / `Its wallet or fund was deleted`                                           |
| G25     | Lock icon aria-label                            | `Locked`                                                                                  |
| G27     | Title template and page titles                  | `%s · ibLedger`; Overview, Transactions, Analytics, Setup, How to use, Set up your ledger |
| G27     | Root metadata description                       | `Track where your money sits and what it's for.`                                          |
| G40     | Averages toggle                                 | `Average`                                                                                 |
| G42     | Toast action after Clear pending                | `Undo`                                                                                    |
| G43     | Note after a capped legend                      | `+{n} more`                                                                               |
| S1      | Heading over the split preview                  | `Breakdown`                                                                               |
| S6      | Locked cell reason                              | `Shares already total 100%`                                                               |
| S8      | Shares card button, dialog, footer              | `Edit`; title `Income shares`; `Revert`, `Save`                                           |
| S8      | Dimmed Edit reason                              | `Funds have unsaved changes`                                                              |
| S9      | Finish setup reason (`BRING_TO_HUNDRED_REASON`) | `Income shares must total 100%`                                                           |

G21 makes the Overspent badge tappable. It reuses whatever the tooltip says; C4 changes that text.

## App changes

### Wrong or misleading

Do these first.

| ID  | Where                                                                                                                                   | Now                                                                                                                                   | Change                                                                                                                                                                                                                                                                                                                                |
| --- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | `setup/wallets-card.tsx:273`, `onboarding/page.tsx:284`, `:341`                                                                         | "This wallet and its history will be removed. You can't undo this."                                                                   | "Its past transactions stay. You can't undo this." for wallets and funds. Skip any copy G13 already changed.                                                                                                                                                                                                                          |
| C2  | `analytics/page.tsx:454`, `:460`, `:549`, `:554`, `:561`, `:566`; `analytics/charts.tsx:548`, `:549`, `:748`                            | "Income", "Spending", "Wallet spending", "Fund spending", "No wallet spending in this selection.", "% of spending"                    | "Money in", "Money out", "Money out by wallet", "Money out by fund", "No money out in this range.", "% of money out". Moves and other entries that net to zero are left out (R1 in `docs/review-followups.md`), but refunds and repayments still count as money in, so the new labels say what the numbers are. Decided: rename only. |
| C3  | `setup/funds-card.tsx:73`, `setup/wallets-card.tsx:60`, `onboarding/page.tsx:620`, `api/funds/route.ts:211`, `api/wallets/route.ts:208` | Four wordings of "Still holds money (including pending). Move it out first."                                                          | One string for wallets and funds: "Balance isn't $0.00, counting pending". The overspent case is G14's string.                                                                                                                                                                                                                        |
| C4  | `tracker/page.tsx:67-70`                                                                                                                | "This fund went below $0 once pending clears; Savings covers the difference."                                                         | "Below $0.00. Savings covers the difference." With pending: "Goes below $0.00 once pending clears. Savings covers the difference."                                                                                                                                                                                                    |
| C5  | `transactions/page.tsx:455`                                                                                                             | "Pending transactions are ones you've recorded but marked as not-yet-settled. Clearing folds..."                                      | "Only the ones matching your filters."                                                                                                                                                                                                                                                                                                |
| C6  | `tracker/lib/api.ts:15`, `:35`, `:41`                                                                                                   | A dropped connection shows the browser's "Failed to fetch" or "Load failed". Server 500s show "Internal Server Error" from the route. | Catch the rejected `fetch`: "Can't reach ibLedger. Check your connection." On status 500 and up, ignore the body: "Server error ({status}). Try again." Fallback: "Something went wrong. Try again."                                                                                                                                  |
| C7  | `setup/wallets-card.tsx:314`, `setup/income-shares-card.tsx:80`, `onboarding/page.tsx:666`                                              | "Out of date"                                                                                                                         | "Couldn't load". It shows when a load failed.                                                                                                                                                                                                                                                                                         |
| C8  | `api/transactions/validation.ts:33`                                                                                                     | "Invalid occurredAt" (shows when the Date field is cleared)                                                                           | "Pick a date"                                                                                                                                                                                                                                                                                                                         |
| C9  | `analytics/lib/granularity.ts:47-51`                                                                                                    | "Last week", "Last month", "Last 3 months", "Last 6 months", "Last year"                                                              | "Past 7 days", "Past month", "Past 3 months", "Past 6 months", "Past year". The ranges are rolling.                                                                                                                                                                                                                                   |
| C10 | `analytics/charts.tsx:550`                                                                                                              | "{count} transactions"                                                                                                                | "{count} line" / "{count} lines". The count is lines, so a transfer counts twice.                                                                                                                                                                                                                                                     |
| C11 | `src/lib/auth.ts:129`, `api/bootstrap/route.ts:12`                                                                                      | "Unauthorized"                                                                                                                        | "You're signed out. Sign in again."                                                                                                                                                                                                                                                                                                   |

### Consistency

| ID  | Where                                                                                                                                                                       | Now                                                                                                                               | Change                                                                                                                                                                                |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C12 | `setup/funds-card.tsx:231`, `setup/income-shares-card.tsx:109`, `components/event-modal-actions.tsx:79`                                                                     | "Confirm", "Save changes"                                                                                                         | "Save". Skip the shares card if S8 already replaced it.                                                                                                                               |
| C13 | `setup/wallets-card.tsx:302`, `:328`; `onboarding/page.tsx:443`, `:473`, `:499`, `:575`                                                                                     | "New wallet", "New fund"                                                                                                          | "Add wallet", "Add fund". Skip what G16 already changed.                                                                                                                              |
| C14 | Every "Failed to ..." toast under `src/app/tracker`                                                                                                                         | "Failed to save", "Failed to load page", "Failed to delete wallet"                                                                | "Couldn't save", "Couldn't load this page", "Couldn't delete wallet". `grep -rn "Failed to" src/app/tracker` finds them all.                                                          |
| C15 | `components/event-modals.tsx:72`, `:82`, `:94`, `:103`; `setup/wallets-card.tsx:105`, `:262`; `onboarding/page.tsx:258`, `:273`, `:316`, `:331`; `setup/funds-card.tsx:172` | "Transaction saved" (on create), "Transaction updated", "Wallet created", "Wallet updated", "Changes saved"                       | Created: "Transaction added", "Income added", "Wallet added", "Fund added". Edited: "Transaction saved", "Income saved", "Wallet renamed", "Fund renamed". Funds card: "Funds saved". |
| C16 | `components/filter-controls.tsx:393`                                                                                                                                        | Type "Expense" (it means "not income")                                                                                            | "Other"                                                                                                                                                                               |
| C17 | `transactions/page.tsx:743`                                                                                                                                                 | "Clear filters"                                                                                                                   | "Reset filters". Clear means clearing pending everywhere else.                                                                                                                        |
| C18 | `onboarding/page.tsx:427`                                                                                                                                                   | "How it works"                                                                                                                    | "How to use"                                                                                                                                                                          |
| C19 | `src/lib/income-shares.ts:8`                                                                                                                                                | "Still gets income. Take it out of Income shares first."                                                                          | "Still has an income share"                                                                                                                                                           |
| C20 | `setup/funds-card.tsx:161`, `api/funds/sync/route.ts:47`                                                                                                                    | "All funds must have a name"                                                                                                      | "Every fund needs a name"                                                                                                                                                             |
| C21 | `transactions/page.tsx:115`, `:120`; `analytics/lib/filters.ts:41`                                                                                                          | "Minimum amount cannot exceed maximum amount", "The From date cannot be after the To date", "Start date cannot be after end date" | "Minimum can't be more than Maximum", "From can't be after To" (both date messages)                                                                                                   |
| C22 | `components/filter-controls.tsx:431`                                                                                                                                        | Minimum placeholder "$0.00"                                                                                                       | "Any", like Maximum                                                                                                                                                                   |
| C23 | `analytics/page.tsx:482`                                                                                                                                                    | "Expanded cashflow chart"                                                                                                         | "Expanded cash flow chart"                                                                                                                                                            |
| C24 | `analytics/charts.tsx:684`                                                                                                                                                  | "Period net:"                                                                                                                     | "Net:"                                                                                                                                                                                |
| C25 | `components/layout/app-shell.tsx:181`                                                                                                                                       | Header "Sign up", hero "Start your ledger" (`src/app/page.tsx:79`) for the same action                                            | "Sign up" in both                                                                                                                                                                     |

### Trim

| ID  | Where                                                                     | Now                                                                                             | Change                                                   |
| --- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| C26 | `tracker/error.tsx:19-21`                                                 | "This page hit a snag" / "Something went wrong while loading your ledger. Give it another try." | Heading "Couldn't load this page". Delete the paragraph. |
| C27 | `tracker/page.tsx:157`                                                    | "They fold into your cleared balance right away."                                               | Delete. The title says it.                               |
| C28 | `tracker/page.tsx:348`                                                    | "No transactions yet. Add your first one to get started."                                       | "No transactions yet." The button is right below.        |
| C29 | `components/income-modal.tsx:109`                                         | "Its fund splits go with it. This can't be undone."                                             | "This can't be undone."                                  |
| C30 | `how-to-use/page.tsx:16`                                                  | "Everything the app assumes you know, in one place."                                            | Delete                                                   |
| C31 | `transactions/page.tsx:570-571`                                           | "No transactions yet" in the card header, repeated by the empty list below                      | Show the count only when it's above 0                    |
| C32 | `analytics/page.tsx:431`                                                  | "{n} filters applied" under the form, already shown in the card header at `:303`                | Delete the one under the form                            |
| C33 | `components/transaction-modal.tsx:278`, `components/income-modal.tsx:123` | "Transaction details" / "Income details" while editing                                          | "Edit transaction" / "Edit income" while editing         |
| C34 | `components/transaction-modal.tsx:365`                                    | " - pending" (renders "Out - Pending")                                                          | " · pending". Skip if G19 removed it.                    |
| C35 | `components/layout/app-shell.tsx:211`                                     | Bare "2026" in the footer                                                                       | "© 2026"                                                 |
| C36 | `analytics/page.tsx:305`                                                  | Filter toggle has an icon and a count, no name                                                  | `aria-label="Filters"`                                   |

## Landing page

`src/app/page.tsx`. The page says "where the money sits, what it's for" four times. Keep the hero,
cut the repeats.

| ID  | Line | Now                                                                                                                                                | Change                                                                                       |
| --- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| L1  | 126  | "ibLedger is a personal ledger where every transaction picks a wallet (where the money sits) and a fund (what it's for). One ledger, two answers." | "A personal ledger where every transaction picks a wallet and a fund."                       |
| L2  | 162  | "The wallet says where the money sits. The fund says what it's for."                                                                               | Delete the caption                                                                           |
| L3  | 188  | "Every line picks one of each. Both views stay balanced."                                                                                          | "Every line picks one of each, so both totals always match."                                 |
| L4  | 207  | "Set your shares across funds and wallets once. Every paycheck allocates itself, with no monthly re-budgeting."                                    | "Set your shares across funds and wallets once. Every paycheck splits by them, to the cent." |
| L5  | 216  | "Always see what you can really spend, not just what's about to clear."                                                                            | "Every balance shows what has cleared, with pending changes beside it."                      |
| L6  | 225  | "Funds floor at $0 and show an overspent badge, with Savings covering the gap."                                                                    | "An overspent fund stops at $0.00 and shows a badge. Savings covers the gap."                |

## How to use page

`src/app/how-to-use/guide.tsx`. Three goals: fix what's wrong, describe the features the UI/UX
work adds, and cut the padding. Use "transaction", not "entry", and "clear", not "settle".
Final text for each section follows. Where a paragraph isn't mentioned, leave it.

### Wallets and funds

- Caption at `:326`: "It left Checking and came out of Groceries."
- `:330`: "Every line picks one of each, so your wallets and your funds always add up to the same
  total."
- Add after `:356`: "New transactions start on the wallet and fund you use most." (G37)

### Setting up

Replace `:364-383` with:

> Add a wallet for each account your money sits in, and a fund for each thing you set money aside
> for. You start with a Bank wallet and a Savings fund, and all income goes to Savings in Bank until
> you change your income shares. You can rename, add and delete them later on the Setup page.
>
> A new ledger starts at $0.00. To bring in money you already have, use Add transaction, not Add
> income, with one In line per wallet for the amount in it. Put it in Savings unless it's already
> set aside for something. For a card you owe on, use an Out line.

The old text said "here" and "head straight to the tracker", which only make sense in onboarding.

### Income shares

Replace `:389-418` with:

> Your income shares decide where every paycheck goes. Each cell in the grid is the percentage of
> every income that lands in that fund and wallet. Together they must come to 100%.
>
> To change them, press Edit on the Income shares card on Setup. Drag a cell's slider or type a
> number. A cell can only take what's left, the unhatched part of its track, so lower one cell
> before raising another. Press Enter in an empty cell to give it everything that's left. Nothing
> is saved until you press Save. Revert undoes every change.
>
> A fund or wallet with no share gets no income. Set its cells to 0 before deleting it.
>
> Income splits by your shares to the cent when you record it. Add income shows the split before
> you save. Changing your shares later doesn't touch past income.

This covers S8 (shares in a dialog), S1 (the preview), C12 (Save, not Confirm) and S3 (the grid
now shows %).

### Entering amounts

`:424`: "Amount fields fill in from the right, so you never type a decimal point. Every amount
field works this way, including the Minimum and Maximum filters."

### Pending and cleared

- `:440`: "New transactions start as Pending; moves and income start cleared. Pending amounts stay
  out of your cleared balance until you clear them." Pending is on by default for transactions
  (off for moves and income since R6), and the old text read as if you turn it on.
- Figure labels at `:278` and `:282`: "cleared balance" and "pending change, not cleared yet". The
  old "on its way in" is wrong when the bracket is negative.
- Add: "Pending transactions show a Pending tag." (G12)
- `:450`: "To clear several at once, filter the Transactions page to Status Pending and press
  Clear pending. It clears only what matches your filters, and the button shows how many. To clear
  everything, use Clear all pending on the Overview."

### Transactions with several lines

Replace `:460-464` with: "One transaction can span several wallets and funds. Press Add line in
Add transaction. Each line has its own wallet, fund, direction, amount and Pending switch. With two
or more lines, the transaction gets a description and each line can have its own. Net total shows
what the whole transaction comes to." (G5)

### Reading a transaction card

- `:473`: "The icon on the left of each transaction shows what kind it is."
- Delete the caption at `:477`.
- `:482`: "The grey line above the description shows the date, wallet and fund. It reads Multiple
  when the lines span more than one wallet or fund. Income shows no fund. Open the transaction to
  see the breakdown."
- Replace the italics paragraph at `:489` (G12 replaces italics with a tag) with: "A move between
  wallets or funds shows the amount moved and where it went, like Checking → Cash. Anything else
  that nets to $0.00, like a refund, shows ± and the amount that went each way." (G2)
- Add: "A wallet or fund you've deleted shows as Name (deleted). Transactions that use one can't
  be edited, only deleted." (G13, G25)

### Moving money

Rename from "Moving money between wallets" and replace `:498-514` with:

> Use Move in Add transaction. Pick a wallet and a fund on each side and the amount. Moving between
> wallets keeps the fund the same, and moving between funds keeps the wallet the same. A move
> changes where the money sits or what it's for, never the total.
>
> This is also how you empty a wallet or fund before deleting it.

Follows G3. If G3 doesn't ship, keep the current section and add one sentence: "To move money
between funds, do the same in one wallet: an Out line on the fund it leaves and an In line on the
fund it joins."

### Overspending

Merge "Why Savings can go negative" (`:534-551`) into this section and replace both with:

> Funds don't go below $0.00. When one would, it stops at $0.00, shows an Overspent badge, and
> Savings covers the difference. A badge marked pending means the fund goes below $0.00 once its
> pending transactions clear.
>
> Every overspent fund's shortfall comes off Savings, so Savings is the only fund that can go
> negative and it never shows a badge. A negative Savings means you've spent more than you've
> recorded coming in. Record any income you haven't entered, or raise Savings' income share.

In the figure at `:294` and its caption at `:524`, rename the example fund from "Spending" to
"Dining", and make the caption: "Dining went $42.00 over, so it shows $0.00 and Savings shows
$42.00 less." "Spending" collides with the Analytics label, and the app's word is fund, not budget.

### Deleting wallets and funds

Replace `:556-567` with:

> You can delete a wallet or fund only when its balance is $0.00, both cleared and with pending,
> and it has no income share. An overspent fund shows $0.00 but isn't there yet, so move money in
> to cover it. Past transactions stay, marked (deleted).
>
> Savings can't be deleted, and you always keep at least one wallet.

### Analytics (new section)

The guide has no Analytics section, and G40 and G18 add controls that need one line each. Add it
after "Reading a transaction card":

> Money in and Money out leave out moves and anything else that nets to $0.00, like a returned
> item.
> The Cash flow chart uses a log scale by default, so small and large weeks fit on one chart.
> Switch it to Linear to compare sizes directly. Average adds a rolling average line to each trend.

Drop the Linear sentence if G18 ships without the toggle.

## Leave alone

- Hero, "Where your money sits. What it's for." Short, and it states the product.
- "Apply" / "Applied" on both filter forms.
- "{n}% left" on the shares pill.
- "A transaction needs at least one line", "Every line needs an amount above $0", "Every line needs
  a wallet and a fund". Specific validation.
- "Delete this transaction?" / "This can't be undone."
- "Finish setting up your ledger before opening this page." It explains a redirect that would
  otherwise feel like a bug.
- Placeholders "e.g. Paycheck", "e.g. Grocery run", "e.g. Checking", "e.g. Groceries".
- "Your last wallet can't be deleted", "Savings can't be deleted".
- API messages the UI can't trigger ("Invalid page", "Missing lines", "Invalid {name}"). They're
  for whoever calls the API.
