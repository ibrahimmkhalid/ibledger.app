import { NextResponse } from "next/server";

import { getEntryDefaults } from "@/db/entry-defaults";
import { requireUser } from "@/lib/auth";

/** The wallet and fund new transactions start on. */
export async function GET() {
  try {
    const { user, response } = await requireUser();
    if (!user) return response;

    return NextResponse.json(await getEntryDefaults(user.id));
  } catch (error) {
    console.error("API: Error fetching entry defaults", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
