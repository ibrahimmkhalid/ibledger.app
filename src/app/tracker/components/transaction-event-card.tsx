"use client";

import { Card } from "@/components/ui/card";

import {
  computeEventDisplayAmount,
  computeEventFundName,
  computeEventWalletName,
  eventMove,
  isIncomeLike,
  zeroNetGross,
} from "@/app/tracker/lib/events";
import { fmtAmount, fmtDateShort } from "@/app/tracker/lib/format";
import type { TransactionEvent } from "@/app/tracker/types";
import { cn } from "@/lib/utils";

import {
  ArrowLeftRightIcon,
  CoinsIcon,
  LockIcon,
  TagIcon,
  TagsIcon,
} from "lucide-react";

export function TransactionEventCard(args: {
  event: TransactionEvent;
  locked: boolean;
  onClick: () => void;
}) {
  const { event: ev, locked, onClick } = args;

  const net = computeEventDisplayAmount(ev);
  const move = eventMove(ev);
  const gross = move ? null : zeroNetGross(ev);
  const places = move
    ? [move.label]
    : [computeEventWalletName(ev), computeEventFundName(ev)];
  const meta = [fmtDateShort(ev.occurredAt), ...places]
    .filter(Boolean)
    .join(" · ");

  return (
    <button
      type="button"
      onClick={onClick}
      className="focus-visible:ring-ring group w-full rounded-lg text-left outline-none focus-visible:ring-2"
    >
      <Card
        size="sm"
        className="group-hover:bg-muted/30 group-focus-visible:bg-muted/30 min-h-11 gap-1 py-1.5"
      >
        <div className="px-3">
          <div className="text-muted-foreground min-w-0 truncate text-xs">
            <span className="tabular-nums">{meta}</span>
          </div>

          <div className="mt-0.5 flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              {/* Three kinds of entry, explained in the how-to-use guide.
                  The title is for pointer users; the meta line above already
                  spells out "Multiple" in text. */}
              {move ? (
                <ArrowLeftRightIcon
                  role="img"
                  aria-label="Move"
                  className="text-muted-foreground mt-[2px] size-3.5 shrink-0 opacity-65"
                />
              ) : isIncomeLike(ev) ? (
                <CoinsIcon
                  aria-hidden
                  className="text-muted-foreground mt-[2px] size-3.5 shrink-0 opacity-65"
                >
                  <title>Income</title>
                </CoinsIcon>
              ) : !ev.isPosting ? (
                <TagsIcon
                  aria-hidden
                  className="text-muted-foreground mt-[2px] size-3.5 shrink-0 opacity-65"
                >
                  <title>Several lines</title>
                </TagsIcon>
              ) : (
                <TagIcon
                  aria-hidden
                  className="text-muted-foreground mt-[2px] size-3.5 shrink-0 opacity-65"
                >
                  <title>Single line</title>
                </TagIcon>
              )}
              <div className="min-w-0 truncate text-sm font-medium">
                {ev.description ?? "(no description)"}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1 text-sm whitespace-nowrap tabular-nums">
              {ev.isPending && (
                <span className="text-2xs bg-muted text-muted-foreground rounded-full px-1.5 py-0.5 font-medium">
                  Pending
                </span>
              )}
              {locked && (
                <LockIcon
                  role="img"
                  aria-label="Locked"
                  className="text-muted-foreground size-3 shrink-0"
                />
              )}
              {move ? (
                <span>{fmtAmount(move.amount)}</span>
              ) : gross !== null ? (
                <span>±{fmtAmount(gross)}</span>
              ) : (
                <span
                  className={cn(
                    net < 0 && "text-destructive",
                    isIncomeLike(ev) && "text-income",
                  )}
                >
                  {fmtAmount(net)}
                </span>
              )}
            </div>
          </div>
        </div>
      </Card>
    </button>
  );
}
