# Todo

What's left from the [branch review](income-shares-branch-review.md), the four agent passes
([1](claude-long-history-walkthrough.md), [2](claude-new-ledger-stress.md),
[3](codex-long-history-stress.md), [4](codex-new-ledger-walkthrough.md)) and a CodeRabbit run on
[PR #9](https://github.com/ibrahimmkhalid/ibledger.app/pull/9), cut to what I think is worth
doing. The ledger-accuracy findings and the follow-ups after them are fixed:
`git log --oneline 057d81e..` lists them.

## Before merging

1. **Fix the Analytics period loop** from [CodeRabbit](#from-coderabbit). Anyone can trigger it
   from the To filter.
2. **Run the owner checklist** in [progress-tracker.md](progress-tracker.md#for-the-owner-at-the-end).
   It has the commands for 0011 and 0012, the backfill check, and what to do after the deploy.

## From CodeRabbit

One CLI run against `main` at `6df2924`. It called all 17 findings major. Nine hold up.

- **Analytics loops forever past 9999-12-31.** `parseIsoDate` accepts that date. The key after
  it is `+010000-01-01`, which sorts below the last key, so `periodKeysBetween` in
  `src/app/api/analytics/periods.ts` never stops. A wide range by day also builds millions of
  points per series. It hangs only the request that asked, until Netlify times it out. Reject
  years outside a sane range and end the loop on a date comparison.
- **The fund trend leaves deleted funds out of the Savings clamp.** A fund overspent by $40 in
  January and deleted later no longer lowers January's Savings point. Only past periods, since a
  fund has to be back at $0.00 before it can be deleted.
- **One failed side request blanks Overview or Transactions.** Both pages load in one
  `Promise.all` with `/api/income-shares` and `/api/entry-defaults`, so either failing hides the
  ledger too.
- **Clear pending checks the count, not the set.** If a second tab swaps one pending entry for
  another, the count still matches and the new one clears. Undo still reverses it.
- **Undo restores by row id.** Two findings, both under Left alone below.

The other eight don't hold. Save sits inside the form. The details dialog gets the unfiltered
event. `amount` is a number. The fund clamp only runs unfiltered. `main` stored Savings'
`incomePull` as `100 - pullSum`, so old paychecks still edit. Only the income POST writes
`incomePull`, so no event mixes income and ordinary lines. Has both checks line signs, not the
net. Onboarding's bootstrap check returns or throws, so it can't stick on the skeleton.

## Watch for

- Two offsetting entries on a deleted wallet or fund can no longer be deleted one at a time,
  since each delete alone leaves money behind. Nothing on the dev branch is in that state. If
  someone hits it, deleting both in one request is the smallest fix.

## Left alone

- The phone + button can sit over a Funds row mid-scroll. The footer already pads 96px on phones,
  so nothing is covered at the end of the page, and Recent transactions follows Funds on
  Overview. More bottom padding wouldn't change what the reviewer saw.
- A wallet with no activity in the range drops off the Balance chart when filtered alone, rather
  than drawing a flat line.
- One snapshot showed an "Add transaction" dialog with a split's lines right after its details
  closed. Not reproduced by the owner either.
- The header overflows at 280px. It fits at 320 and 375, and I wouldn't chase 280.
- The first weekly label reads Monday June 8 while totals start June 13. The bucket is the week
  of June 8, so the label is right.
- One Transactions response after Undo reported a count of 0, and the next read was correct. The
  count and page queries run separately. Not reproduced.
- Undo after the cleared event changed in another tab restores by row id. It needs an edit in
  another tab inside the toast's lifetime. CodeRabbit also found an older toast can undo a newer
  clear of the same entry, for the same reason.
- The first load test's four DELETE 500s. Every cleanup since, over 1,900 deletes, went through
  without a retry, and deletes now run in a transaction under the per-user lock.
