"use client";

import { sliderShare } from "@/lib/income-shares";
import { cn } from "@/lib/utils";

const SAVINGS_HATCH =
  "repeating-linear-gradient(-45deg,transparent,transparent 3px,rgba(255,255,255,.18) 3px,rgba(255,255,255,.18) 6px)";

const LOCKED_HATCH =
  "repeating-linear-gradient(-45deg,transparent 0 3px,currentColor 3px 6px)";

/** One share on a 0 to 100 track. Past the ceiling is hatched and out of reach. */
export function ShareSlider(args: {
  share: number;
  ceiling: number;
  color: string;
  hatched?: boolean;
  disabled?: boolean;
  onPress: () => void;
  onChange: (share: number) => void;
}) {
  const { share, ceiling, color, hatched, disabled, onPress, onChange } = args;
  const readOnly = ceiling === 0;
  const inert = disabled || readOnly;

  function shareAt(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return sliderShare((e.clientX - rect.left) / rect.width, ceiling);
  }

  return (
    <div
      aria-hidden
      className={cn(
        "group relative h-6 min-w-24 flex-1 select-none",
        !inert && "cursor-pointer",
      )}
      style={{ touchAction: "none" }}
      onPointerDown={(e) => {
        if (inert) return;
        // Keeps focus where it is, so a half-typed number is dropped, not committed.
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        onPress();
        onChange(shareAt(e));
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          onChange(shareAt(e));
        }
      }}
    >
      <div className="bg-muted absolute inset-0 overflow-hidden rounded-md">
        <div
          className="absolute inset-y-0 left-0"
          style={{
            width: `${share}%`,
            backgroundColor: color,
            ...(hatched ? { backgroundImage: SAVINGS_HATCH } : {}),
          }}
        />
        <div
          className="text-foreground/8 group-hover:text-foreground/15 absolute inset-y-0 right-0"
          style={{
            left: `${ceiling}%`,
            backgroundImage: LOCKED_HATCH,
          }}
        />
      </div>
      {!readOnly && (
        <div
          className="border-border bg-card absolute top-1/2 h-4 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border shadow-md"
          style={{ left: `${share}%` }}
        />
      )}
    </div>
  );
}
