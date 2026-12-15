import type { MouseEvent } from "react";

let dirtyCount = 0;

function onBeforeUnload(e: BeforeUnloadEvent) {
  e.preventDefault();
}

/** Attach as a ref while a draft has unsaved changes. */
export function trackUnsavedDraft() {
  dirtyCount += 1;
  if (dirtyCount === 1) window.addEventListener("beforeunload", onBeforeUnload);
  return () => {
    dirtyCount -= 1;
    if (dirtyCount === 0)
      window.removeEventListener("beforeunload", onBeforeUnload);
  };
}

export function canLeave() {
  return dirtyCount === 0 || window.confirm("Discard unsaved changes?");
}

export function confirmLeave(e: MouseEvent) {
  if (!canLeave()) e.preventDefault();
}
