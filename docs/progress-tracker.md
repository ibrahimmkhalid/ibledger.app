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

Status is `todo`, `done`, `partial` or `skipped`. Anything other than `todo` or `done` says why in
Notes.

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
| G37 | Default to the wallet and fund used most        | todo   | Migration must be applied by hand pre-push.                                                               |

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

| ID    | Change                                      | Status | Notes |
| ----- | ------------------------------------------- | ------ | ----- |
| C1    | Delete confirm body says history is removed | todo   |       |
| C2    | Income/Spending become Money in/Money out   | todo   |       |
| C3    | One balance-not-zero reason                 | todo   |       |
| C4    | Overspent badge text                        | todo   |       |
| C5    | Clear pending dialog text                   | todo   |       |
| C6    | Network and server errors in api.ts         | todo   |       |
| C7    | "Out of date" becomes "Couldn't load"       | todo   |       |
| C8    | Cleared date error                          | todo   |       |
| C9    | Rolling range labels                        | todo   |       |
| C10   | Line count in cash flow hover               | todo   |       |
| C11   | Signed-out error                            | todo   |       |
| C12   | Save, not Confirm or Save changes           | todo   |       |
| C13   | Add wallet, Add fund                        | todo   |       |
| C14   | Couldn't, not Failed to                     | todo   |       |
| C15   | Create and edit toasts                      | todo   |       |
| C16   | Type filter "Other"                         | todo   |       |
| C17   | Reset filters                               | todo   |       |
| C18   | Onboarding "How to use" link                | todo   |       |
| C19   | Income share delete reason                  | todo   |       |
| C20   | Every fund needs a name                     | todo   |       |
| C21   | Filter range errors                         | todo   |       |
| C22   | Minimum placeholder "Any"                   | todo   |       |
| C23   | "cash flow" in aria label                   | todo   |       |
| C24   | "Net:" in trend hover                       | todo   |       |
| C25   | "Sign up" in both places                    | todo   |       |
| C26   | Error page heading                          | todo   |       |
| C27   | Clear all pending dialog text               | todo   |       |
| C28   | Overview empty state                        | todo   |       |
| C29   | Income delete confirm                       | todo   |       |
| C30   | How to use subtitle                         | todo   |       |
| C31   | Transactions count only above 0             | todo   |       |
| C32   | Duplicate filter count on Analytics         | todo   |       |
| C33   | Edit transaction / Edit income titles       | todo   |       |
| C34   | " · pending" in breakdown                   | todo   |       |
| C35   | Footer year                                 | todo   |       |
| C36   | Analytics filter toggle aria-label          | todo   |       |
| L1    | Landing intro                               | todo   |       |
| L2    | Landing caption                             | todo   |       |
| L3    | Landing "both totals match"                 | todo   |       |
| L4    | Landing income shares                       | todo   |       |
| L5    | Landing pending                             | todo   |       |
| L6    | Landing overspent                           | todo   |       |
| Guide | Wallets and funds                           | todo   |       |
| Guide | Setting up                                  | todo   |       |
| Guide | Income shares                               | todo   |       |
| Guide | Entering amounts                            | todo   |       |
| Guide | Pending and cleared                         | todo   |       |
| Guide | Transactions with several lines             | todo   |       |
| Guide | Reading a transaction card                  | todo   |       |
| Guide | Moving money                                | todo   |       |
| Guide | Overspending                                | todo   |       |
| Guide | Deleting wallets and funds                  | todo   |       |
| Guide | Analytics (new)                             | todo   |       |

## Open questions for the owner

None yet.

## Session log

- 2026-11-30: tracker added.
