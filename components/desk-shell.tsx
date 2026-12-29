import { Suspense, type ReactNode } from "react";
import { SignOutButton, UserButton } from "@clerk/nextjs";
import { useSecureMode } from "@/lib/client-data";

type DeskSection = "families" | "stock" | "distribution" | "report";

const NAV_ITEMS: {
  id: DeskSection;
  number: string;
  label: string;
  href?: string;
}[] = [
  { id: "families", number: "01", label: "Families", href: "/families" },
  { id: "stock", number: "02", label: "Stock", href: "/stock" },
  { id: "distribution", number: "03", label: "Distribution", href: "/distribution" },
  { id: "report", number: "04", label: "Monthly report", href: "/report" },
];

export function DeskShell({
  activeSection,
  children,
}: {
  activeSection: DeskSection;
  children: ReactNode;
}) {
  const secure = useSecureMode();
  const activeLabel = NAV_ITEMS.find((item) => item.id === activeSection)?.label ?? "Workspace";

  return (
    <div className="desk-layout">
      <aside className="sidebar" aria-label="Main navigation">
        <a className="brand" href="/families" aria-label="Ration Desk home">
          <span className="brand-mark" aria-hidden="true">RD</span>
          <span className="brand-copy">
            <strong>Ration Desk</strong>
            <small>COMMUNITY SUPPORT</small>
          </span>
        </a>

        <div className="nav-caption">WORKSPACE</div>
        <nav className="primary-nav">
          {NAV_ITEMS.map((item) => {
            const isActive = item.id === activeSection;
            const className = `nav-item${isActive ? " is-active" : ""}`;

            return item.href ? (
              <a
                className={className}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                key={item.id}
              >
                <span className="nav-number">{item.number}</span>
                <span>{item.label}</span>
                {isActive && <span className="nav-current" aria-hidden="true" />}
              </a>
            ) : (
              <span className="nav-item is-unavailable" aria-disabled="true" key={item.id}>
                <span className="nav-number">{item.number}</span>
                <span>{item.label}</span>
                <span className="nav-soon">Soon</span>
              </span>
            );
          })}
        </nav>

        <div className="sidebar-note">
          <span className="note-dot" aria-hidden="true" />
          <div>
            <strong>{secure ? "Staff workspace" : "Local preview"}</strong>
            <p>
              {secure
                ? "Invited accounts only. Use fictional data during development."
                : "Use fictional data only. This preview saves on this device."}
            </p>
          </div>
        </div>

        {secure && (
          <div className="signout-form">
            <SignOutButton redirectUrl="/login">
              <button className="signout-button" type="button">Sign out</button>
            </SignOutButton>
          </div>
        )}
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{activeLabel}</strong>
          </div>
          <div className="topbar-actions">
            <div className="preview-badge">
              <span className="preview-pulse" aria-hidden="true" />
              {secure ? "STAFF WORKSPACE" : "DEVELOPMENT PREVIEW"}
            </div>
            {secure && (
              <Suspense>
                <UserButton />
              </Suspense>
            )}
          </div>
        </header>
        <div className="page-content">{children}</div>
        <footer className="page-footer">
          <span>Ration Desk <span aria-hidden="true">·</span> {activeLabel}</span>
          <span>{secure ? "Invited staff only" : "Fictional data only during local preview"}</span>
        </footer>
      </main>
    </div>
  );
}
