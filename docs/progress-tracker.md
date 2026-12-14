# Progress tracker

Tracks the work in `docs/ui-ux-audit.md` and `docs/copy-audit.md`. Each session picks up the first
`todo` row and works down, in the order below (the audit's "Shipping" order).

## Rules for each session

- One commit per ID. The commit that ships an ID also flips its row here, so the tracker never
  says done for work that isn't committed.
- Verify every commit with `bun run typecheck && bun run lint && bun run test` and check the exit
  codes.
- The owner usually has a dev server on port 3000. Don't run `next build` while it's up.
- Phases 1 to 5 use only the strings in the copy audit's "Text for UI/UX findings" table. A string
  that isn't there gets a plain placeholder, named in the commit message and in Notes below.
- Don't touch `src/app/how-to-use/guide.tsx` before phase 6.
- `git log --oneline 1bfe9fd..` lists what has shipped.

Status is `todo`, `done`, `partial`, `skipped` or `blocked`. Anything other than `todo` or `done`
says why in Notes.

## For the owner, at the end

Whoever finishes the last phase: before calling the work done, walk the owner through every item
here. Add to this list when a session leaves something only the owner can do.

Where it stands on 2026-12-13: the branch is pushed and
[PR #9](https://github.com/ibrahimmkhalid/ibledger.app/pull/9) is open. The dev branch and the
beta-dev branch the Netlify deploy preview uses both have 0011 and 0012, and the backfill check
returned no rows on beta-dev. Prod has neither. Merging deploys to prod, so steps 1 to 3 come
first. Run every step from the repo root in one shell, or note `$SINCE` down for step 4.

1. Get the prod connection string and note the time. `neonctl` fetches the URL, so it stays out
   of shell history. `branches list` shows which branch is prod. Without a branch name, `cs`
   picks the project's default branch.

   ```sh
   bun x neonctl auth
   bun x neonctl projects list
   bun x neonctl branches list --project-id <project-id>
   PROD_URL=$(bun x neonctl cs <prod-branch> --project-id <project-id>)
   SINCE=$(psql "$PROD_URL" -Atc "select now()::timestamp")
   ```

2. Apply 0011, then 0012 (G37). Both only add, so the version on `main` keeps working. The new
   code reads `income_shares`, and `src/lib/auth.ts` reads users with `select()`, so the new
   version fails without either. `-1` runs each file as one transaction.

   ```sh
   psql "$PROD_URL" -v ON_ERROR_STOP=1 -1 -f drizzle/0011_income_shares.sql
   psql "$PROD_URL" -v ON_ERROR_STOP=1 -1 -f drizzle/0012_entry_defaults.sql
   ```

   Not `drizzle-kit migrate` or `push`. Prod has no `__drizzle_migrations` table, so `migrate`
   starts again at 0000. `push` skips the 0011 backfill and drops `pull_percentage` early.

3. Check the backfill. It puts every share in the oldest live wallet, rounds ordinary fund shares
   down to half points and gives Savings the rest. This should return no rows. It also catches
   ledgers that got no shares and shares on deleted funds or wallets.

   ```sh
   psql "$PROD_URL" <<'SQL'
   select u.id
   from users u
   left join income_shares s on s.user_id = u.id
   left join funds f on f.id = s.fund_id and f.user_id = u.id and f.deleted_at is null
   left join wallets w on w.id = s.wallet_id and w.user_id = u.id and w.deleted_at is null
   where u.deleted_at is null
     and (u.onboarded or exists (select 1 from funds where user_id = u.id and deleted_at is null))
   group by u.id
   having coalesce(sum(s.share), 0) <> 100
      or count(s.share) <> count(f.id) or count(s.share) <> count(w.id);
   SQL
   ```

   Then merge PR #9. Until the deploy is live, the old app can still change fund percentages,
   create ledgers and delete entries without touching `income_shares`, so keep that window short.

4. Once the deploy is live, run step 3 again, then list the funds the old app changed after the
   backfill. Run it soon after the deploy, since fund edits in the new app show up too.

   ```sh
   psql "$PROD_URL" -v since="$SINCE" <<'SQL'
   select f.user_id, f.id, f.name, f.pull_percentage, coalesce(sum(s.share), 0) as share
   from funds f
   left join income_shares s on s.user_id = f.user_id and s.fund_id = f.id
   where f.deleted_at is null and not f.is_savings
     and greatest(f.created_at, f.updated_at) > :'since'
   group by f.id
   order by f.user_id, f.id;
   SQL
   ```

   Compare `share` with `pull_percentage`. Small gaps are the backfill's rounding. A ledger
   created during the rollout shows `share` 0 on every fund, because the new app gives a ledger
   with no shares 100% Savings on first load, and step 3 can't see that. Fix your own ledger in
   Setup. For anyone else's, it's a prod write or a note to them.

5. Apply 0013 once you're sure you won't roll back. A Netlify rollback brings back the old
   version, which still reads `pull_percentage`.

   ```sh
   psql "$PROD_URL" -v ON_ERROR_STOP=1 -1 -f drizzle/0013_drop_fund_pull_percentage.sql
   ```

## 1. Safety

| ID  | Finding                                                     | Status | Notes                                     |
| --- | ----------------------------------------------------------- | ------ | ----------------------------------------- |
| G1  | Details dialog opens with focus on Delete                   | done   |                                           |
| G13 | Deleted wallets and funds are unmarked in history           | done   |                                           |
| G14 | Overspent fund shows $0.00 but "still holds money"          | done   | Setup only; onboarding is rebuilt in G16. |
| G25 | Entries on a deleted wallet or fund fail on edit; lock them | done   |                                           |

## 2. Income shares

| ID  | Finding                                     | Status | Notes                                                                                              |
| --- | ------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------- |
| S1  | Add income shows no preview of the split    | done   |                                                                                                    |
| S8  | Shares move into a dialog (also settles S5) | done   | Draft stays on the page when the dialog closes.                                                    |
| S5  | "% left" sits far from Confirm              | done   | Settled by S8: the pill sits beside Save.                                                          |
| S3  | Shares have no % unit                       | done   |                                                                                                    |
| S9  | Finish setup disables with no reason        | done   |                                                                                                    |
| S4  | Fund and wallet colors collide and shift    | done   | Wallet swatches dropped from the grid only; the Wallets card keeps its swatch as the chart legend. |
| S7  | Phone grid cuts wallet names at 96px        | done   |                                                                                                    |
| S2  | Unsaved Setup drafts vanish on navigation   | done   | Placeholder copy: "Discard unsaved changes?" (window.confirm). In-app back/forward isn't guarded.  |
| S6  | Locked cell reason is a `title` attribute   | done   | Tap or click shows a toast; title kept for hover.                                                  |
| S11 | Income breakdown lists Savings first        | done   | Sorted client side; transaction breakdowns keep entry order.                                       |
| S10 | At 100% the whole grid is hatched           | done   | Lighter hatch, full strength on hover.                                                             |

## 3. Quick general wins

| ID  | Finding                                                | Status | Notes                                                                                   |
| --- | ------------------------------------------------------ | ------ | --------------------------------------------------------------------------------------- |
| G8  | Filter panels open by default                          | done   |                                                                                         |
| G4  | Enter does not save in any dialog                      | done   | Dialogs only. Enter in a Setup fund name is left to G16.                                |
| G9  | Phone header stacks three buttons                      | done   |                                                                                         |
| G36 | Overview wallet order is undefined                     | done   |                                                                                         |
| G11 | Amount sits on the meta line                           | done   | Landing card mirror updated. The guide's ExampleTransaction mirror followed in phase 6. |
| G12 | Pending is shown only as italics                       | done   |                                                                                         |
| G15 | Add income: half-width amount, focus, unlabeled switch | done   |                                                                                         |
| G35 | Signing in lands on the marketing page                 | done   | afterSignOutUrl moved to ClerkProvider.                                                 |
| G24 | Trend charts draw nothing for one data point           | done   |                                                                                         |
| G40 | Dotted average lines; hide by default                  | done   |                                                                                         |
| G28 | Income amounts aren't green                            | done   |                                                                                         |
| G30 | Funds card "Previously saved" box                      | done   |                                                                                         |
| G31 | Spending stat red at $0.00; Pending stat unclear       | done   |                                                                                         |
| G41 | Savings changes color on the fund trend chart          | done   | Slate line, no hatch: Plotly lines can't take a pattern.                                |
| G27 | Every browser tab is titled "ibLedger"                 | done   |                                                                                         |
| G32 | Duplicate "Transactions" heading, card-in-card list    | done   |                                                                                         |
| G34 | View all button, dead glow, Plotly legend tip          | done   |                                                                                         |

## 4. Entry flows

| ID  | Finding                                         | Status | Notes                                                                                                     |
| --- | ----------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------- |
| G5  | Editor shows two description boxes for one line | done   | Also: amount first with an Out/In toggle, Net total and trash only with 2+ lines.                         |
| G3  | No direct way to move money                     | done   | Placeholder copy: "From and To can't match". Added a Pending switch (defaults on). Guide text is phase 6. |
| G2  | Zero-net entries read as $0.00                  | done   | Shape-based (C1) with ± gross. Guide text is phase 6.                                                     |
| G19 | Details view shows disabled inputs              | done   |                                                                                                           |
| G20 | Dialog errors render at the top                 | done   | Error renders in the footer, above the buttons.                                                           |
| G37 | Default to the wallet and fund used most        | done   | Migration 0012 applied to the dev branch. Apply it to prod before pushing.                                |

## 5. Larger pieces

| ID  | Finding                                      | Status | Notes                                                                                                                                                                                                                                                                                                               |
| --- | -------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G6  | Transaction filters in the URL               | done   | URL read once on mount, written with history.replaceState on each load. Apply/Applied kept; no debounce.                                                                                                                                                                                                            |
| G7  | Overview rows link to filtered Transactions  | done   |                                                                                                                                                                                                                                                                                                                     |
| G16 | Setup and onboarding use four editing models | done   | Funds use the wallet model via a shared EntriesCard; onboarding renders SetupEditor. FundModal, the funds draft and /api/funds/sync are gone. Placeholder copy: "Income shares have unsaved changes" (Finish setup). Dev server's .next/types/validator.ts still names the deleted sync route until it regenerates. |
| G39 | Analytics drops empty periods                | done   | Fills from the range start (or first posting) to the range end (or last posting); nothing when the range has no postings.                                                                                                                                                                                           |
| G43 | Trend charts drop series after the sixth     | done   | Keeps the six largest, notes "+n more" under the inline chart (not the expanded one).                                                                                                                                                                                                                               |
| G18 | Cash flow log scale unlabeled                | done   | Log stays the default; toggle in the card header. Not in the expanded dialog header.                                                                                                                                                                                                                                |
| G17 | Six manual Refresh buttons                   | done   | Setup cards show Refresh only after a failed load; Overview, Transactions and Analytics keep one each.                                                                                                                                                                                                              |
| G21 | Small touch targets, hover-only explanations | done   |                                                                                                                                                                                                                                                                                                                     |
| G23 | Detail control N/A and all-disabled states   | done   |                                                                                                                                                                                                                                                                                                                     |
| G26 | Analytics and Transactions filters differ    | done   | FilterPanel in filter-controls.tsx; Analytics loses its Filters card.                                                                                                                                                                                                                                               |
| G42 | Clear pending has no undo                    | done   | New POST /api/transactions/mark-pending. Placeholder copy: "Couldn't undo". Undo binds one param per row, so a clear over ~65k rows can't be undone.                                                                                                                                                                |

## 6. Copy

Starts once phases 1 to 5 are done. One commit per ID, and one per guide section.

| ID    | Change                                      | Status  | Notes                                                                                                                                      |
| ----- | ------------------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| C1    | Delete confirm body says history is removed | done    | Shipped with G13.                                                                                                                          |
| C2    | Income/Spending become Money in/Money out   | done    |                                                                                                                                            |
| C3    | One balance-not-zero reason                 | done    | Shared as HOLDS_MONEY_REASON in src/lib/money.ts.                                                                                          |
| C4    | Overspent badge text                        | done    |                                                                                                                                            |
| C5    | Clear pending dialog text                   | done    |                                                                                                                                            |
| C6    | Network and server errors in api.ts         | done    |                                                                                                                                            |
| C7    | "Out of date" becomes "Couldn't load"       | done    | Both Setup card markers; onboarding renders the same cards (G16).                                                                          |
| C8    | Cleared date error                          | done    |                                                                                                                                            |
| C9    | Rolling range labels                        | done    |                                                                                                                                            |
| C10   | Line count in cash flow hover               | done    |                                                                                                                                            |
| C11   | Signed-out error                            | done    |                                                                                                                                            |
| C12   | Save, not Confirm or Save changes           | done    | Funds and shares Confirm already gone (G16, S8). Dropped the unused labels prop.                                                           |
| C13   | Add wallet, Add fund                        | done    | Shipped with G16.                                                                                                                          |
| C14   | Couldn't, not Failed to                     | done    |                                                                                                                                            |
| C15   | Create and edit toasts                      | done    | No Funds card toast left to rename (G16).                                                                                                  |
| C16   | Type filter "Other"                         | done    |                                                                                                                                            |
| C17   | Reset filters                               | done    |                                                                                                                                            |
| C18   | Onboarding "How to use" link                | done    |                                                                                                                                            |
| C19   | Income share delete reason                  | done    |                                                                                                                                            |
| C20   | Every fund needs a name                     | skipped | Moot: the funds draft and its name check are gone (G16).                                                                                   |
| C21   | Filter range errors                         | done    | Client messages only; the API's stay for API callers.                                                                                      |
| C22   | Minimum placeholder "Any"                   | done    |                                                                                                                                            |
| C23   | "cash flow" in aria label                   | done    |                                                                                                                                            |
| C24   | "Net:" in trend hover                       | done    |                                                                                                                                            |
| C25   | "Sign up" in both places                    | skipped | Kept the hero's Start your ledger: it fills the slot that says Open your ledger when signed in, and beside Sign in it reads as signing up. |
| C26   | Error page heading                          | done    |                                                                                                                                            |
| C27   | Clear all pending dialog text               | done    |                                                                                                                                            |
| C28   | Overview empty state                        | done    |                                                                                                                                            |
| C29   | Income delete confirm                       | done    |                                                                                                                                            |
| C30   | How to use subtitle                         | done    |                                                                                                                                            |
| C31   | Transactions count only above 0             | done    |                                                                                                                                            |
| C32   | Duplicate filter count on Analytics         | done    | Settled by G26: FilterPanel shows one count.                                                                                               |
| C33   | Edit transaction / Edit income titles       | done    |                                                                                                                                            |
| C34   | " · pending" in breakdown                   | done    |                                                                                                                                            |
| C35   | Footer year                                 | done    |                                                                                                                                            |
| C36   | Analytics filter toggle aria-label          | done    | Settled by G26: the FilterPanel toggle shows the word Filters.                                                                             |
| L1    | Landing intro                               | done    |                                                                                                                                            |
| L2    | Landing caption                             | done    |                                                                                                                                            |
| L3    | Landing "both totals match"                 | done    |                                                                                                                                            |
| L4    | Landing income shares                       | done    |                                                                                                                                            |
| L5    | Landing pending                             | done    |                                                                                                                                            |
| L6    | Landing overspent                           | done    |                                                                                                                                            |
| Guide | Wallets and funds                           | done    | Also says new transactions start on the pair used most (G37).                                                                              |
| Guide | Setting up                                  | done    |                                                                                                                                            |
| Guide | Income shares                               | done    | Figure shows % like the grid (S3).                                                                                                         |
| Guide | Entering amounts                            | done    |                                                                                                                                            |
| Guide | Pending and cleared                         | done    | Caption says cleared, not settled.                                                                                                         |
| Guide | Transactions with several lines             | done    |                                                                                                                                            |
| Guide | Reading a transaction card                  | done    | Also: Move in the icon legend (G2), the lock icon (G25), and filtered cards showing only matching lines (R4).                              |
| Guide | Moving money                                | done    | The form lets both sides differ, so the same-fund and same-wallet sentences are phrased as how-to.                                         |
| Guide | Overspending                                | done    | Merged Why Savings can go negative into it; example fund renamed Dining.                                                                   |
| Guide | Deleting wallets and funds                  | done    |                                                                                                                                            |
| Guide | Analytics (new)                             | done    | Dropped the returned-item example: a refund entered on its own still counts as money in.                                                   |

## 7. Review follow-ups

From the second review and the load test, written up in `docs/review-followups.md`. Done before
phase 6.

| ID  | Finding                                             | Status  | Notes                                                    |
| --- | --------------------------------------------------- | ------- | -------------------------------------------------------- |
| R14 | Clerk rate limits broke routes under load           | done    | `3b6b3ea`. Found by the load test.                       |
| R2  | Series colours collide                              | done    | `c7f13dd`.                                               |
| R1  | Analytics counts moves as income and spending       | done    | `9edd190`.                                               |
| R6  | Moves and income start pending                      | done    | `0aa7a49`. Owner decision: both start cleared.           |
| R5  | Move form opens with From and To the same           | done    | `10229bd`.                                               |
| R3  | Details dialog shows $0.00 for moves; edit as lines | done    | `75e3fc2`.                                               |
| R13 | Stale "Three kinds of entry" comment                | done    | Removed with R3.                                         |
| R8  | Cancel keeps the abandoned draft                    | done    | `9d69255`.                                               |
| R4  | Filters show multi-line entries at full amount      | done    | `647bf4c`. Min and max still compare the full amount.    |
| R7  | Entry defaults cache an empty count; count moves    | done    | `39d5838`.                                               |
| R9  | Phone Transactions list starts 390px down           | done    | `455c09a`. Desktop layout not re-checked in the browser. |
| R10 | Setup summary shows an unsaved shares draft         | done    | `c5b6dbe`.                                               |
| R11 | Analytics Refresh fills a row on phones             | done    | `18e5653`.                                               |
| R12 | Trend legends cut off long names                    | done    | `dd29a30`.                                               |
| R15 | Detail sizes change after a search                  | done    | Owner picked option 1: span from the whole ledger.       |
| —   | Name the hidden trend series                        | skipped | Owner decision: the "+n more" count is enough.           |

## 8. Browser check of the copy phase

Phase 6 shipped after every browser pass, so none of its strings have been seen in a running app.
`git log --oneline ab09af2..357faa0` lists its commits. Check each one on the `dev-real-user` dev
server, signed in as `claude-dev-account` from `docs/dev-accounts.md`. Ask the owner to start
the server.

Run the check against a full ledger, not the account's 15 entries. `.claude/sim/sim.py` (stdlib
only, gitignored) writes about 1,900 entries over 2025-01-01 to 2026-11-30: paychecks through
income shares, rent, bills, dining, card payments, ATM moves, refunds and multi-line entries, with
the last 10 days pending.

1. Record the account's wallets, funds, shares and highest entry id.
2. `python3 .claude/sim/sim.py > .claude/sim/sim.json`, then `python3 .claude/sim/serve.py` to
   serve it on port 8799 with CORS.
3. The page script that loaded it last time is gone. Write a new one and run it in the browser as
   the dev account: create the SIM wallets and funds, PUT the shares to `/api/income-shares`,
   then POST the events to `/api/transactions`, six at a time. Income POSTs carry `shares`, the
   rows `GET /api/income-shares` returns. Keep every `eventId` the POSTs return: cleanup deletes
   those and nothing else.
4. Afterwards, clean up as "Load test" in `docs/review-followups.md` says, and confirm the account
   matches step 1. Retry any DELETE that answers 500.

| ID  | Finding                            | Status | Notes                   |
| --- | ---------------------------------- | ------ | ----------------------- |
| V1  | Phase 6 strings and guide, desktop | done   | See "Copy phase check". |
| V2  | Phase 6 strings and guide, phone   | done   | See "Copy phase check". |

### Copy phase check

Run on 2026-12-09 against 1,931 simulated entries, at 1280px.

Passed on desktop: every landing and footer string, the guide's text and examples, and each
copy commit with a string that shows in the app. Seen in place: Money in and Money out, Past 7
days, "27 lines" and Net in the chart hovers, Expanded cash flow chart, the Overspent reason,
both Clear pending dialogs, Pick a date, Add/Edit/details titles and Save, Transaction added and
saved, Income added and deleted, the income delete confirm, Other, Any, Reset filters, the count
hidden on an empty list, Minimum can't be more than Maximum, Fund added and renamed, Income shares
saved, both delete reasons, Couldn't load on a Setup card, onboarding's How to use, and the
Can't reach and Server error toasts (with fetch stubbed in the page).

Not seen, code read instead: the pending Overspent badge (no fund in the data qualified), the
Overview empty state, the tracker error page, and the "Couldn't …" fallbacks that show only for a
non-Error throw.

Found, left for the owner:

- 188eb8f's "You're signed out. Sign in again." never reaches the app. `auth.protect()` in
  `src/middleware.ts` answers a signed-out `/api` call with Clerk's 404 HTML first, so the
  client shows "Something went wrong. Try again." The same 404 hit one of 1,931 load POSTs, likely
  a session token expiring mid-request. Owner decision: fix it and keep both auth checks. The
  first fix, `3f4592d`, let `/api` through to each route's own 401, so a route that forgot
  `requireUser()` would have been open. `9020891` replaced it: the middleware checks the session
  on `/api` and answers with a JSON 401 instead of `auth.protect()`'s 404.
- The Transactions From and To inputs set `min` and `max`, so Chrome blocks Apply with its own
  "Value must be … or earlier." and af2bb6c's "From can't be after To" toast is only a fallback.
  Owner decision: leave it.
- The landing example card shows today's date in UTC, so evenings in the Americas show tomorrow.
  Pre-existing. Owner decision: fix it. In `783e831`, the browser swaps in its local date after
  hydration.
- New entries defaulted to ABCDEFG and Groceries, not the sim's most-used pair. Expected: G37
  caches the pair for a month.

Passed on a phone (390px, iPhone 12 Pro preset): the landing page, the guide, the breakdown's
"Out · Pending", the Overspent badge's tap toast, the filter panel, Clear pending, Add transaction
with Move starting cleared, Analytics, and Setup's tap toast for "Still has an income share".

Found and fixed on a phone: signed in, the guide's header held the section menu and Open your
ledger, which didn't fit, so the page scrolled sideways (`6dbb5c3`).

Found on a phone, fixed afterwards: with real balances, the Overview's Wallets and Funds tables
scrolled sideways inside their cards and cut off the pending figure. Owner decision: fix it. In
`0aae95b`, phones show the pending figure under the balance, and long names wrap. That keeps
the Balance column, where Setup instead moves the balance under the name.

Afterwards the account matched its starting data exactly: wallets ABCDEFG and Cash, funds
Groceries, Rent and Savings, the same shares, and its 15 entries (highest id 1133). The SIM
wallets and funds and a "QA Copy" fund are soft-deleted. All 1,932 DELETEs went through without a
retry.

## Placeholder text added in phases 1 to 5

Phase 6 reviewed each one and kept it, and the owner signed off on 2026-12-04. They are short, say
what happened, and match the copy audit's terms.

| ID  | Where                                                 | Placeholder                          |
| --- | ----------------------------------------------------- | ------------------------------------ |
| S2  | `window.confirm` when leaving Setup with a draft      | `Discard unsaved changes?`           |
| G3  | Move form error when From and To are the same pair    | `From and To can't match`            |
| G3  | aria-label on the Transaction / Move switch           | `Kind`                               |
| G42 | Toast when Undo fails                                 | `Couldn't undo`                      |
| G16 | Finish setup reason while shares have unsaved changes | `Income shares have unsaved changes` |

## Notes for the copy phase

Phases 1 to 5 moved or removed some of the strings the copy audit points at. Find each by text.

- C1 is done (G13 used the same string).
- C3: the fund and wallet reasons now live in `deleteReason` in `setup/funds-card.tsx` and
  `setup/wallets-card.tsx`. Onboarding no longer has its own copy (G16).
- C12: the Funds card's Confirm and the shares card's Confirm are gone (G16, S8). "Save changes" in
  `event-modal-actions.tsx` is still there.
- C13 is done (G16 uses `Add wallet` and `Add fund`).
- C15: wallet and fund toasts come from `EntriesCard` as `${Noun} created`, `updated`, `deleted`.
  The Funds card's "Changes saved" is gone.
- C20 is moot: the funds draft and `/api/funds/sync` are deleted. The add dialog says "Give the
  fund a name".
- C31: the count moved beside the Transactions h1 (G32).
- C32 and C36 are resolved by the shared `FilterPanel` (G26): one "No filters applied" and a
  labelled Filters toggle.
- C34: " - pending" is still in the phone breakdown in `transaction-modal.tsx`.
- S9's `BRING_TO_HUNDRED_REASON` is gone with the old onboarding page (G16).
- The guide's `ExampleTransaction` in `how-to-use/guide.tsx` still has the old card layout. G11 put
  the amount on the description row; mirror `ExampleTransactionCard` in `src/app/page.tsx`.
- The guide's Setup and Income shares sections describe the old funds draft (Confirm, Revert).
  The copy audit's rewrite covers income shares; the Setting up text should match the wallet-style
  funds card too.

- Phase 7 changed behaviour the guide describes: moves and income start cleared, Edit on a move
  opens the Move form, filtered cards show only the matching lines, and Analytics leaves moves
  out of income and spending. See "For phase 6" in `docs/review-followups.md`.

## Browser verification

Checked with `claude-dev-account` from `docs/dev-accounts.md` on the `dev-real-user` dev server,
at 1280px on 2026-11-30 and at 390px (iPhone 12 Pro preset) on 2026-12-01.

Passed on desktop: G1, G2, G3, G4, G5, G6, G7, G8, G11, G12, G15, G16, G17, G18, G19, G20, G23,
G26, G27, G28, G31, G32, G34, G35, G36, G37, G39, G40, G42, S1, S2, S3, S4, S6, S8, S10, S11.

Passed on a phone: G2 (±), G4, G9, G11, G13, G16 (guide, setup, Finish setup and its unsaved
shares reason), G21, G24, G25, G32, G41, G43, S3, S7, S8, S9.

Found and fixed, one commit each:

- The Linear cash flow axis read "$−3,000" (`9edafb4`).
- G27: nested tracker pages lost the "· ibLedger" suffix (`029550e`).
- G6: the Transactions nav link cleared the URL but kept the old filters (`eb3830d`).
- G3: From and To headings were larger than the other labels, and an error from one mode stayed
  after switching to the other (`d6aa8c7`).
- S3: empty share cells showed a lone "%" (`2ba7648`).
- The wallet and fund trend axes read "$−200" (`7b194aa`).
- A locked transaction opened with its Edit tooltip showing (`e2185f3`).
- The Overview wallet and fund links were 14px tall on a phone (`d56631e`), and the footer links
  16px (`a2e9c52`).

G14 passed on a phone: an overspent fund shows $0.00, and its delete button gives "Overspent by
$1.00" as tooltip and toast.

Settled with the owner:

- Analytics, not from this work: the Detail options came from the date span of the last
  response, and that response is already filtered. After a search narrowed the data, Detail could
  show a size the chart wasn't using, and Apply turned on again right after applying. Seen with
  "Market run", All time, Monthly. The owner picked basing the span on the whole ledger (R15).

The dev account is back to its starting data: wallets ABCDEFG and Cash, funds Groceries, Rent
and Savings, 15 transactions. The AUDIT wallet and funds made for these checks are soft-deleted.

## Session log

- 2026-11-30: tracker added. Phases 1 to 5 done except G37 (blocked). Phase 6 not started; the copy
  audit asks for a different implementer.
- 2026-11-30, second session: G37 built and migration 0012 applied to the dev branch. Dev
  credentials saved to `docs/dev-accounts.md`. Desktop browser pass done; see Browser
  verification for what's left.
- 2026-12-01: fixed G27, G6, G3 and S3 from the desktop pass, plus negative ticks on the trend
  axes. Phone pass and the remaining flows done; phase 6 (copy) is ready for its implementer.
- 2026-12-01, later: the locked Edit tooltip no longer opens on its own, the Overview and footer
  links have larger tap areas, and G14 passed. Phases 1 to 5 are verified. The Analytics Detail
  control waits on the owner.
- 2026-12-01, review: a second UI/UX pass and a load test with 1,931 simulated transactions
  (`docs/review-followups.md`). The load test found Clerk rate limiting every API request (R14).
  R1 to R14 done, one commit each. Sim and QA data deleted; the dev account is back to its
  starting data.
- 2026-12-02: phase 6 done. Every C, L and guide item shipped, one commit each, except C25
  (skipped, see its note). C20 was already moot, C32 and C36 were settled by G26. The guide's
  example card now matches the tracker's layout (G11). The five placeholder strings stay.
- 2026-12-09: V1 and V2 done against 1,931 simulated entries. One header fix; two findings wait
  on the owner. Sim data deleted and the dev account is back to its starting data.
- 2026-12-09: fixed the signed-out 404 (`3f4592d`, replaced by `9020891` so the middleware still
  guards `/api`) and the Overview tables on a phone (`0aae95b`).
- 2026-12-10: the landing example date follows the viewer's time zone (`783e831`). The From and
  To `min`/`max` stay.
