import { Suspense } from "react";
import { Nav, NavList } from "./Nav";
import { site } from "@/content/site";

function Box({
  title,
  children,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`border border-rule ${className}`}>
      <h2 className="m-0 bg-olive-dark px-2 text-sm font-bold text-cream">{title}</h2>
      <div className="p-2">{children}</div>
    </section>
  );
}

export function Sidebar() {
  return (
    <aside className="flex flex-col gap-4 text-sm">
      <Box title="navigation">
        <nav aria-label="Main">
          <Suspense fallback={<NavList />}>
            <Nav />
          </Suspense>
        </nav>
      </Box>
      <Box title="elsewhere" className="hidden md:block">
        <ul className="m-0 list-none p-0">
          {site.links.map((l) => (
            <li key={l.label} className="px-2">
              <a href={l.href}>{l.label}</a>
            </li>
          ))}
        </ul>
      </Box>
      {process.env.NODE_ENV === "development" && (
        <Box title="dev">
          <ul className="m-0 list-none p-0">
            <li className="px-2">
              <a href="/dev/github">github check</a>
            </li>
          </ul>
        </Box>
      )}
      <Box title="status" className="hidden md:block">
        <dl className="m-0 px-2">
          <dt className="text-ink-muted">location</dt>
          <dd className="m-0 mb-1">{site.location}</dd>
          <dt className="text-ink-muted">updated</dt>
          <dd className="m-0">{site.updated}</dd>
        </dl>
      </Box>
    </aside>
  );
}
