import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { isDevTestingEnabled } from "@/lib/dev-testing";

const isPublicRoute = createRouteMatcher(["/", "/how-to-use"]);
// API routes check the session themselves and answer a JSON 401.
const isApiRoute = createRouteMatcher(["/api(.*)"]);

const middleware = isDevTestingEnabled()
  ? () => NextResponse.next()
  : clerkMiddleware(async (auth, req) => {
      if (!isPublicRoute(req) && !isApiRoute(req)) {
        await auth.protect();
      }
    });

export default middleware;

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
