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

| ID  | Finding                                                | Status | Notes                                                                                                           |
| --- | ------------------------------------------------------ | ------ | --------------------------------------------------------------------------------------------------------------- |
| G8  | Filter panels open by default                          | done   |                                                                                                                 |
| G4  | Enter does not save in any dialog                      | done   | Dialogs only. Enter in a Setup fund name is left to G16.                                                        |
| G9  | Phone header stacks three buttons                      | done   |                                                                                                                 |
| G36 | Overview wallet order is undefined                     | done   |                                                                                                                 |
| G11 | Amount sits on the meta line                           | done   | Landing card mirror updated. The guide's ExampleTransaction mirror still has the old layout; fix it in phase 6. |
| G12 | Pending is shown only as italics                       | done   |                                                                                                                 |
| G15 | Add income: half-width amount, focus, unlabeled switch | done   |                                                                                                                 |
| G35 | Signing in lands on the marketing page                 | done   | afterSignOutUrl moved to ClerkProvider.                                                                         |
| G24 | Trend charts draw nothing for one data point           | done   |                                                                                                                 |
| G40 | Dotted average lines; hide by default                  | done   |                                                                                                                 |
| G28 | Income amounts aren't green                            | done   |                                                                                                                 |
| G30 | Funds card "Previously saved" box                      | done   |                                                                                                                 |
| G31 | Spending stat red at $0.00; Pending stat unclear       | done   |                                                                                                                 |
| G41 | Savings changes color on the fund trend chart          | done   | Slate line, no hatch: Plotly lines can't take a pattern.                                                        |
| G27 | Every browser tab is titled "ibLedger"                 | done   |                                                                                                                 |
| G32 | Duplicate "Transactions" heading, card-in-card list    | done   |                                                                                                                 |
| G34 | View all button, dead glow, Plotly legend tip          | done   |                                                                                                                 |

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

| ID    | Change                                      | Status  | Notes                                                    |
| ----- | ------------------------------------------- | ------- | -------------------------------------------------------- |
| C1    | Delete confirm body says history is removed | done    | Shipped with G13.                                        |
| C2    | Income/Spending become Money in/Money out   | todo    |                                                          |
| C3    | One balance-not-zero reason                 | todo    |                                                          |
| C4    | Overspent badge text                        | todo    |                                                          |
| C5    | Clear pending dialog text                   | todo    |                                                          |
| C6    | Network and server errors in api.ts         | todo    |                                                          |
| C7    | "Out of date" becomes "Couldn't load"       | todo    |                                                          |
| C8    | Cleared date error                          | todo    |                                                          |
| C9    | Rolling range labels                        | todo    |                                                          |
| C10   | Line count in cash flow hover               | todo    |                                                          |
| C11   | Signed-out error                            | todo    |                                                          |
| C12   | Save, not Confirm or Save changes           | todo    |                                                          |
| C13   | Add wallet, Add fund                        | done    | Shipped with G16.                                        |
| C14   | Couldn't, not Failed to                     | todo    |                                                          |
| C15   | Create and edit toasts                      | todo    |                                                          |
| C16   | Type filter "Other"                         | todo    |                                                          |
| C17   | Reset filters                               | todo    |                                                          |
| C18   | Onboarding "How to use" link                | todo    |                                                          |
| C19   | Income share delete reason                  | todo    |                                                          |
| C20   | Every fund needs a name                     | skipped | Moot: the funds draft and its name check are gone (G16). |
| C21   | Filter range errors                         | todo    |                                                          |
| C22   | Minimum placeholder "Any"                   | todo    |                                                          |
| C23   | "cash flow" in aria label                   | todo    |                                                          |
| C24   | "Net:" in trend hover                       | todo    |                                                          |
| C25   | "Sign up" in both places                    | todo    |                                                          |
| C26   | Error page heading                          | todo    |                                                          |
| C27   | Clear all pending dialog text               | todo    |                                                          |
| C28   | Overview empty state                        | todo    |                                                          |
| C29   | Income delete confirm                       | todo    |                                                          |
| C30   | How to use subtitle                         | todo    |                                                          |
| C31   | Transactions count only above 0             | todo    |                                                          |
| C32   | Duplicate filter count on Analytics         | todo    |                                                          |
| C33   | Edit transaction / Edit income titles       | todo    |                                                          |
| C34   | " · pending" in breakdown                   | todo    |                                                          |
| C35   | Footer year                                 | todo    |                                                          |
| C36   | Analytics filter toggle aria-label          | todo    |                                                          |
| L1    | Landing intro                               | todo    |                                                          |
| L2    | Landing caption                             | todo    |                                                          |
| L3    | Landing "both totals match"                 | todo    |                                                          |
| L4    | Landing income shares                       | todo    |                                                          |
| L5    | Landing pending                             | todo    |                                                          |
| L6    | Landing overspent                           | todo    |                                                          |
| Guide | Wallets and funds                           | todo    |                                                          |
| Guide | Setting up                                  | todo    |                                                          |
| Guide | Income shares                               | todo    |                                                          |
| Guide | Entering amounts                            | todo    |                                                          |
| Guide | Pending and cleared                         | todo    |                                                          |
| Guide | Transactions with several lines             | todo    |                                                          |
| Guide | Reading a transaction card                  | todo    |                                                          |
| Guide | Moving money                                | todo    |                                                          |
| Guide | Overspending                                | todo    |                                                          |
| Guide | Deleting wallets and funds                  | todo    |                                                          |
| Guide | Analytics (new)                             | todo    |                                                          |

## Before pushing

- Apply `drizzle/0012_entry_defaults.sql` (G37) to the prod branch first. The dev branch already
  has it. `src/lib/auth.ts` reads users with `select()`, so prod code without the columns fails
  every signed-in request.

## Placeholder text added in phases 1 to 5

None of these are in the copy audit yet. Phase 6 should settle each one.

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

## Browser verification (in progress)

Checked on 2026-11-30 at 1280px with the dev account (`.claude/dev-account.md`), using the
`dev-real-user` dev server on port 3000.

Passed: G1, G2 (move), G3, G4 (desktop dialog), G5, G7, G8, G11, G12, G15, G17, G18, G19,
G20, G23, G26, G28, G31, G32 (desktop), G34, G35, G36, G37, G39, G40, G42, S1, S2,
S3, S4, S6, S8, S10, S11, G16 (add, rename, delete a fund on Setup).

Found and fixed: the Linear cash flow axis read "$−3,000" (commit `9edafb4`).

Found, not fixed yet. Fix each in its own commit, then recheck:

- G27: nested tracker pages are titled "Transactions", not "Transactions · ibLedger". The plain
  string title in `src/app/tracker/layout.tsx` drops the root template for its children. Give it
  `{ default: "Overview · ibLedger", template: "%s · ibLedger" }` and check every tab title.
- G6: clicking the Transactions nav link while filtered clears the URL but keeps the old filters
  on screen. Remount the view on a URL change the page didn't write itself (remember the last
  search `writeQueryToUrl` wrote, and bump a key when `useSearchParams` differs from it).
- G3: the From and To headings in the Move form are larger than the Date and Description labels;
  use the `Label` style. The previous mode's error stays visible after switching modes; clear it
  on switch.
- S3: empty share cells show a lone "%". Hide it while the input is empty and unfocused.

Still to check, mostly at 390px (iPhone 12 Pro preset):

- G9 header and FAB, G21 Pending switch hit area and tappable Overspent badge.
- G4 in the phone drawer: body scrolls, footer stays pinned, Enter submits.
- G32 list without its card, G11 meta line no longer truncating.
- S7 phone grid in the shares drawer, S8 summary on a phone.
- G13 and G25: add a wallet, give it a net-zero two-line transaction (also checks G2's ±), delete
  the wallet, then check "(deleted)", the lock icon and the dimmed Edit.
- G16 onboarding at `/tracker/onboarding`: guide step, Setup cards, Finish setup.
- G43 only shows with more than six funds; G41 Savings colour on the fund trend chart; G24
  markers on a one-point series.

Test data left on the dev account: a pending $5.00 "AUDIT move" (ABCDEFG → Cash, Nov 30, 2026)
and a soft-deleted "AUDIT fund 2". Delete the move through the UI when done.

## Session log

- 2026-11-30: tracker added. Phases 1 to 5 done except G37 (blocked). Phase 6 not started; the copy
  audit asks for a different implementer.
- 2026-11-30, second session: G37 built and migration 0012 applied to the dev branch. Dev
  credentials saved to `.claude/dev-account.md`. Desktop browser pass done; see Browser
  verification for what's left.
