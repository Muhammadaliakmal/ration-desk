import type { Metadata } from "next";
import { connection } from "next/server";
import { ClerkProvider } from "@clerk/nextjs";
import { isSecureMode } from "@/lib/clerk/config";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ration Desk",
  description: "Monthly ration distribution for a welfare desk",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Clerk keys may be supplied at runtime; render per request, not at build time.
  await connection();
  // Without Clerk keys the app stays usable as the local preview.
  return (
    <html lang="en">
      <body>{isSecureMode() ? <ClerkProvider>{children}</ClerkProvider> : children}</body>
    </html>
  );
}
