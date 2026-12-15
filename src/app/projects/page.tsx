import type { Metadata } from "next";
import { PageTitle } from "@/components/PageTitle";
import { projects } from "@/content/site";

export const metadata: Metadata = { title: "projects" };

export default function ProjectsPage() {
  return (
    <div>
      <PageTitle sub={`${projects.length} entries`}>projects</PageTitle>
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {projects.map((p) => (
          <li key={p.name} className="border border-rule">
            <div className="flex items-baseline justify-between gap-4 border-b border-rule bg-cream-light px-3 py-1">
              <h2 className="m-0 text-base font-bold">
                {p.href ? <a href={p.href}>{p.name}</a> : <span>{p.name}</span>}
              </h2>
              <span className="text-sm text-ink-muted">{p.year}</span>
            </div>
            <div className="px-3 py-2">
              <p className="m-0">{p.summary}</p>
              <p className="m-0 mt-1 text-xs text-ink-muted">[{p.tags.join("] [")}]</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
