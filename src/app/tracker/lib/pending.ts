import { toast } from "sonner";

import { apiJson } from "@/app/tracker/lib/api";

export type ClearPendingResponse = { cleared: number; ids: number[] };

/** Register the mounted view's current refresh callback. */
export function refreshOnUndo(refresh: () => void) {
  return () => {
    window.addEventListener("pending-restored", refresh);
    return () => window.removeEventListener("pending-restored", refresh);
  };
}

export function toastCleared(res: ClearPendingResponse) {
  const noun = res.cleared === 1 ? "transaction" : "transactions";
  toast.success(`Cleared ${res.cleared.toLocaleString()} pending ${noun}`, {
    action: {
      label: "Undo",
      onClick: () => {
        apiJson("/api/transactions/mark-pending", {
          method: "POST",
          body: JSON.stringify({ ids: res.ids }),
        })
          .then(() => window.dispatchEvent(new Event("pending-restored")))
          .catch((e: unknown) =>
            toast.error(e instanceof Error ? e.message : "Couldn't undo"),
          );
      },
    },
  });
}
