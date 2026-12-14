import { NextResponse } from "next/server";

/**
 * Clerk sessions are cleared by the client-side SignOutButton in the desk
 * shell. This route remains as a harmless fallback for plain form posts.
 */
export async function POST(request: Request) {
  const { origin } = new URL(request.url);
  return NextResponse.redirect(`${origin}/login`, { status: 303 });
}
