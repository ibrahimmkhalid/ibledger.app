"use client";

import { Button } from "@/components/ui/button";
import { UnavailableActionButton } from "@/app/tracker/components/unavailable-action-button";

export function EventModalActions(args: {
  hasInitialEvent: boolean;
  editing: boolean;
  /** Uses a deleted wallet or fund, so it can be deleted but not edited. */
  locked?: boolean;
  busy: boolean;
  /** Sits right above the buttons, so it is seen beside Save. */
  error?: string | null;
  onDelete?: () => void;
  onStartEdit?: () => void;
  onCancelEdit?: () => void;
}) {
  const {
    hasInitialEvent,
    editing,
    locked,
    busy,
    error,
    onDelete,
    onStartEdit,
    onCancelEdit,
  } = args;

  return (
    <div className="flex w-full flex-col gap-2">
      {error && <div className="text-destructive text-sm">{error}</div>}
      {/* w-full: as a content-sized flex child of DialogFooter, justify-between
          had nothing to distribute and Delete ended up 8px from Edit. */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {hasInitialEvent && (
            <Button
              type="button"
              variant="destructive"
              onClick={onDelete}
              disabled={busy}
            >
              Delete
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasInitialEvent && !editing && locked && (
            <UnavailableActionButton
              variant="outline"
              size="default"
              label="Can't edit"
              reason="Its wallet or fund was deleted"
              autoFocus
            >
              Edit
            </UnavailableActionButton>
          )}
          {hasInitialEvent && !editing && !locked && (
            <Button
              type="button"
              variant="outline"
              onClick={onStartEdit}
              disabled={busy}
              autoFocus
            >
              Edit
            </Button>
          )}
          {hasInitialEvent && editing && (
            <Button
              type="button"
              variant="outline"
              onClick={onCancelEdit}
              disabled={busy}
            >
              Cancel
            </Button>
          )}

          {(!hasInitialEvent || editing) && (
            <Button type="submit" disabled={busy}>
              Save
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
