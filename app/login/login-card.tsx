export default function LoginCard({
  error,
  children,
  showPreviewLink = false,
}: {
  error?: string;
  children: React.ReactNode;
  showPreviewLink?: boolean;
}) {
  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <span className="login-mark" aria-hidden="true">RD</span>
        <p className="eyebrow">RATION DESK <span>•</span> STAFF ACCESS</p>
        <h1 id="login-title">Sign in to the desk</h1>
        <p className="login-copy">
          Access is limited to Google accounts invited by the project owner. New accounts start as volunteers.
        </p>

        {error && <p className="form-error" role="alert">{error}</p>}
        {children}

        {showPreviewLink && (
          <a className="login-link" href="/families">Continue to the local preview</a>
        )}
      </section>
    </main>
  );
}
