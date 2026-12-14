# Todo

What's left from the [branch review](income-shares-branch-review.md) and the four agent passes
([1](claude-long-history-walkthrough.md), [2](claude-new-ledger-stress.md),
[3](codex-long-history-stress.md), [4](codex-new-ledger-walkthrough.md)), cut to what I think is
worth doing. The ledger-accuracy findings and the follow-ups after them are fixed:
`git log --oneline 057d81e..` lists them.

## Before pushing

1. **Run the owner checklist** in [progress-tracker.md](progress-tracker.md#for-the-owner-at-the-end).
   It covers 0011, the backfill check, and 0013 after the deploy.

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
  another tab inside the toast's lifetime.
- The first load test's four DELETE 500s. Every cleanup since, over 1,900 deletes, went through
  without a retry, and deletes now run in a transaction under the per-user lock.
