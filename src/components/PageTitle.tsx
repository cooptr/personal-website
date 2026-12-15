export function PageTitle({ children, sub }: { children: React.ReactNode; sub?: string }) {
  return (
    <header className="mb-6 border-b border-rule pb-3">
      <h1 className="m-0 text-xl leading-tight font-bold text-olive-dark">{children}</h1>
      {sub && <p className="m-0 mt-1 text-sm text-ink-muted">{sub}</p>}
    </header>
  );
}
