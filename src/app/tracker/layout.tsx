import type { Metadata } from "next";

export const metadata: Metadata = { title: "Overview" };

export default function TrackerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="mx-auto w-full max-w-6xl px-4 py-6">{children}</div>;
}
