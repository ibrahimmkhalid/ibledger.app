import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { isDevTestingEnabled } from "@/lib/dev-testing";

const isPublicRoute = createRouteMatcher(["/", "/how-to-use"]);
const isApiRoute = createRouteMatcher(["/api(.*)"]);

const middleware = isDevTestingEnabled()
  ? () => NextResponse.next()
  : clerkMiddleware(async (auth, req) => {
      if (isPublicRoute(req)) return;

      // auth.protect() answers API calls with a 404 page; the client needs JSON.
      if (isApiRoute(req)) {
        const { userId } = await auth();
        if (!userId) {
          return NextResponse.json(
            { error: "You're signed out. Sign in again." },
            { status: 401 },
          );
        }
        return;
      }

      await auth.protect();
    });

export default middleware;

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
