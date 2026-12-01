import { toast } from "sonner";

import { apiJson } from "@/app/tracker/lib/api";

export type ClearPendingResponse = { cleared: number; ids: number[] };

/** The toast after a clear. Undo marks the same rows pending again. */
export function toastCleared(
  res: ClearPendingResponse,
  onUndone: () => Promise<void>,
) {
  const noun = res.cleared === 1 ? "transaction" : "transactions";
  toast.success(`Cleared ${res.cleared.toLocaleString()} pending ${noun}`, {
    action: {
      label: "Undo",
      onClick: () => {
        apiJson("/api/transactions/mark-pending", {
          method: "POST",
          body: JSON.stringify({ ids: res.ids }),
        })
          .then(onUndone)
          .catch((e: unknown) =>
            toast.error(e instanceof Error ? e.message : "Couldn't undo"),
          );
      },
    },
  });
}
