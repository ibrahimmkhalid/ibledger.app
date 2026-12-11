"use client";

import { useSyncExternalStore } from "react";

import { fmtDateShort } from "@/app/tracker/lib/format";

function subscribe() {
  return () => {};
}

// fmtDateShort formats in UTC, so pin the local date to UTC midnight.
function localToday() {
  const now = new Date();
  return fmtDateShort(
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())),
  );
}

export function LocalToday(args: { serverDate: string }) {
  return useSyncExternalStore(subscribe, localToday, () => args.serverDate);
}
