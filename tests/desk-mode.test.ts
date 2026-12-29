import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import RootLayout from "@/app/layout";
import StockPage from "@/app/stock/page";
import DistributionPage from "@/app/distribution/page";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@clerk/nextjs", () => ({
  ClerkProvider: ({ children }: { children: ReactNode }) => children,
  SignOutButton: ({ children }: { children: ReactNode }) => children,
  UserButton: () => "Test account menu",
}));

afterEach(() => vi.unstubAllEnvs());

async function renderDesk(secure: boolean) {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://desk.example.test");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test_public");
  vi.stubEnv("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "pk_test_demo");
  vi.stubEnv("CLERK_SECRET_KEY", secure ? "sk_test_demo" : undefined);
  const layout = await RootLayout({
    children: [createElement(StockPage, { key: "stock" }), createElement(DistributionPage, { key: "distribution" })],
  });
  // Client components never have access to server secrets.
  vi.stubEnv("CLERK_SECRET_KEY", undefined);
  return renderToStaticMarkup(layout);
}

it("PA1/PA3 keeps the staff toolbar and shared storage labels after the server selects secure mode", async () => {
  const html = await renderDesk(true);
  expect(html).toContain("Staff workspace");
  expect(html).toContain("Sign out");
  expect(html).toContain("Test account menu");
  expect(html).not.toMatch(/local preview|development preview|saved in this browser|sk_test_demo/i);
});

it("keeps preview mode with public keys alone", async () => {
  const html = await renderDesk(false);
  expect(html).toContain("Local preview");
  expect(html).not.toMatch(/Sign out|Test account menu/);
});
