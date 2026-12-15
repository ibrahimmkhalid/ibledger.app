import type { Metadata } from "next";

// Templates don't inherit, so this repeats the root's.
export const metadata: Metadata = {
  title: { default: "Overview", template: "%s · ibLedger" },
};

export default function TrackerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="mx-auto w-full max-w-6xl px-4 py-6">{children}</div>;
}
