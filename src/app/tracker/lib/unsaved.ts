import type { MouseEvent } from "react";

// Set by a page with drafts. The browser asks before unloading, and AppShell
// links ask before navigating away.
let unsaved = false;

function onBeforeUnload(e: BeforeUnloadEvent) {
  e.preventDefault();
}

export function setUnsavedChanges(next: boolean) {
  if (unsaved === next) return;
  unsaved = next;
  if (next) window.addEventListener("beforeunload", onBeforeUnload);
  else window.removeEventListener("beforeunload", onBeforeUnload);
}

/** A stable ref callback for the page root: clears the flag on unmount. */
export function clearUnsavedOnUnmount() {
  return () => setUnsavedChanges(false);
}

/** Link onClick: cancels the navigation unless the user agrees to discard. */
export function confirmLeave(e: MouseEvent) {
  if (!unsaved) return;
  if (window.confirm("Discard unsaved changes?")) setUnsavedChanges(false);
  else e.preventDefault();
}
