import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import { isSecureMode } from "@/lib/clerk/config";

// Login, Clerk callbacks and API routes stay reachable so they can return
// clear errors. API routes enforce access in their route handlers and RLS.
const isPublicRoute = createRouteMatcher(["/login(.*)", "/auth(.*)", "/api(.*)"]);

const clerkProxy = clerkMiddleware(
  async (auth, request) => {
    if (!isPublicRoute(request)) {
      await auth.protect();
    }
  },
  { signInUrl: "/login" },
);

type ClerkEvent = Parameters<typeof clerkProxy>[1];

/** Next.js 16 proxy: Clerk session refresh plus optimistic route protection. */
export async function proxy(request: NextRequest, event: ClerkEvent) {
  if (!isSecureMode()) {
    return NextResponse.next();
  }
  return clerkProxy(request, event);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
