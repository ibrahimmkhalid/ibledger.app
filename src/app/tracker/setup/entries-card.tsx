"use client";

import { useRef, useState, type ReactNode } from "react";

import { toast } from "sonner";
import {
  CheckIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { trackUnsavedDraft } from "@/app/tracker/lib/unsaved";
import { apiJson } from "@/app/tracker/lib/api";
import { NameModal } from "@/app/tracker/components/name-modal";
import { ClearedWithPending } from "@/app/tracker/components/cleared-with-pending";
import { useConfirm } from "@/app/tracker/components/confirm-dialog";
import { UnavailableActionButton } from "@/app/tracker/components/unavailable-action-button";
import { cn } from "@/lib/utils";

export type Entry = {
  id: number;
  name: string;
  balance: number;
  balanceWithPending: number;
};

export type EntryKind = {
  noun: "wallet" | "fund";
  /** Capitalised noun, for titles and toasts. */
  Noun: "Wallet" | "Fund";
  title: string;
  endpoint: string;
  placeholder: string;
};

function EntryRow<T extends Entry>(props: {
  kind: EntryKind;
  entry: T;
  swatch: ReactNode;
  deleteReason: string | null;
  busy: boolean;
  onReload: () => Promise<boolean>;
  onDelete: (entry: T) => Promise<void>;
}) {
  const { kind, entry, swatch, deleteReason, busy, onReload, onDelete } = props;
  const [prevServerName, setPrevServerName] = useState(entry.name);
  const [name, setName] = useState(entry.name);
  const [isSaving, setIsSaving] = useState(false);
  const savingRef = useRef(false);

  if (prevServerName !== entry.name) {
    setPrevServerName(entry.name);
    setName(entry.name);
  }

  const isDirty = name.trim() !== entry.name;

  async function save() {
    const trimmed = name.trim();
    // The check button is disabled in both cases; this covers Enter.
    if (!trimmed) return;
    if (trimmed === entry.name) {
      setName(entry.name);
      return;
    }
    if (savingRef.current) return;

    savingRef.current = true;
    setIsSaving(true);
    try {
      await apiJson(kind.endpoint, {
        method: "PATCH",
        body: JSON.stringify({ id: entry.id, name: trimmed }),
      });
      toast.success(`${kind.Noun} renamed`);
      await onReload();
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : `Couldn't update ${kind.noun}`,
      );
      setName(entry.name);
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  function revert() {
    setName(entry.name);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      void save();
    } else if (e.key === "Escape") {
      revert();
      e.currentTarget.blur();
    }
  }

  return (
    <TableRow>
      <TableCell>{swatch}</TableCell>
      <TableCell>
        <div className="relative">
          <Input
            ref={isDirty ? trackUnsavedDraft : undefined}
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`${kind.Noun} name`}
            aria-label={`Name of ${entry.name}`}
            disabled={busy || isSaving}
            className={cn(
              "w-full min-w-0",
              isDirty && "pr-18 sm:pointer-fine:pr-12",
            )}
          />
          {/* Hidden rather than unmounted, so showing it shifts nothing. */}
          <div
            className={cn(
              "absolute inset-y-0 right-1 flex items-center gap-1",
              !isDirty && "invisible",
            )}
          >
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => void save()}
              disabled={busy || isSaving || !name.trim()}
              aria-label={`Save name for ${entry.name}`}
              className="text-muted-foreground hover:text-foreground"
            >
              <CheckIcon />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={revert}
              disabled={busy || isSaving}
              aria-label={`Undo name change for ${entry.name}`}
              className="text-muted-foreground hover:text-foreground"
            >
              <XIcon />
            </Button>
          </div>
        </div>
        {/* Phones have no Balance column, so it sits under the name. */}
        <div className="mt-1 text-xs tabular-nums sm:hidden">
          <ClearedWithPending
            cleared={entry.balance}
            withPending={entry.balanceWithPending}
          />
        </div>
      </TableCell>
      <TableCell className="hidden text-right text-sm tabular-nums sm:table-cell">
        <ClearedWithPending
          cleared={entry.balance}
          withPending={entry.balanceWithPending}
        />
      </TableCell>
      <TableCell className="text-right">
        <div className="inline-flex items-center gap-2 sm:gap-1">
          {deleteReason === null ? (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => void onDelete(entry)}
              disabled={busy || isSaving}
              aria-label={`Delete ${entry.name}`}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2Icon />
            </Button>
          ) : (
            <UnavailableActionButton
              label={`Can't delete ${entry.name}`}
              reason={deleteReason}
            >
              <Trash2Icon />
            </UnavailableActionButton>
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}

/**
 * Wallets or funds. Names commit on Enter or the check button, Escape
 * reverts; Add opens a dialog and Delete confirms first.
 */
export function EntriesCard<T extends Entry>(args: {
  kind: EntryKind;
  entries: T[];
  swatch: (entry: T) => ReactNode;
  /** Mirrors the DELETE handler's guard; null when the delete can go ahead. */
  deleteReason: (entry: T) => string | null;
  onReload: () => Promise<boolean>;
}) {
  const { kind, entries, swatch, deleteReason, onReload } = args;
  const { confirm, confirmDialog } = useConfirm();
  const [busy, setBusy] = useState(false);
  // A mutation can land while the reload that follows it fails, which leaves
  // the list below out of date. Editing it again would act on stale rows.
  const [stale, setStale] = useState(false);
  const locked = busy || stale;

  async function reload() {
    const ok = await onReload();
    setStale(!ok);
    return ok;
  }

  const [createOpen, setCreateOpen] = useState(false);
  const [modalKey, setModalKey] = useState(0);

  function openCreate() {
    setModalKey((n) => n + 1);
    setCreateOpen(true);
  }

  // Rethrows instead of toasting; NameModal shows the reason by the field.
  async function create(name: string) {
    setBusy(true);
    try {
      await apiJson(kind.endpoint, {
        method: "POST",
        body: JSON.stringify({ name }),
      });
      setCreateOpen(false);
      toast.success(`${kind.Noun} added`);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function remove(entry: T) {
    const ok = await confirm({
      title: `Delete "${entry.name}"?`,
      description: "Its past transactions stay. You can't undo this.",
      confirmLabel: `Delete ${kind.noun}`,
      destructive: true,
    });
    if (!ok) return;

    setBusy(true);
    try {
      await apiJson(kind.endpoint, {
        method: "DELETE",
        body: JSON.stringify({ id: entry.id }),
      });
      toast.success(`${kind.Noun} deleted`);
      await reload();
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : `Couldn't delete ${kind.noun}`,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {confirmDialog}

      <NameModal
        key={`create-${kind.noun}-${modalKey}`}
        open={createOpen}
        onOpenChange={setCreateOpen}
        title={`Add ${kind.noun}`}
        noun={kind.noun}
        placeholder={kind.placeholder}
        busy={busy}
        onSave={create}
      />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>{kind.title}</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              {stale && (
                <>
                  <span className="text-muted-foreground text-xs">
                    Couldn&apos;t load
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void reload()}
                    disabled={busy}
                  >
                    <RefreshCwIcon />
                    Refresh
                  </Button>
                </>
              )}
              <Button size="sm" onClick={openCreate} disabled={locked}>
                <PlusIcon />
                Add {kind.noun}
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-0"></TableHead>
                <TableHead className="sm:w-1/2">Name</TableHead>
                <TableHead className="hidden text-right sm:table-cell">
                  Balance
                </TableHead>
                <TableHead className="w-0"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry) => (
                <EntryRow
                  key={entry.id}
                  kind={kind}
                  entry={entry}
                  swatch={swatch(entry)}
                  deleteReason={deleteReason(entry)}
                  busy={locked}
                  onReload={reload}
                  onDelete={remove}
                />
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
