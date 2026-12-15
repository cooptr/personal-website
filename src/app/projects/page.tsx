import type { Metadata } from "next";
import { PageTitle } from "@/components/PageTitle";
import { site } from "@/content/site";
import { getProjects } from "@/lib/github";

export const metadata: Metadata = { title: "projects" };

export default async function ProjectsPage() {
  const projects = await getProjects();
  return (
    <div>
      <PageTitle sub={`${projects.length} entries`}>projects</PageTitle>
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {projects.map((p) => (
          <li key={p.name} id={p.name} data-project={p.name} className="scroll-mt-4 border border-rule">
            <div className="flex items-baseline justify-between gap-4 border-b border-rule bg-cream-light px-3 py-1">
              <h2 className="m-0 text-base font-bold">
                {p.href ? <a href={p.href}>{p.name}</a> : <span>{p.name}</span>}
              </h2>
              <span className="text-sm text-ink-muted">{p.year}</span>
            </div>
            <div className="px-3 py-2">
              <p className="m-0" data-summary>{p.detail?.summary ?? p.summary}</p>
              <p className="m-0 mt-1 text-xs text-ink-muted" data-tags={(p.detail?.tags ?? p.tags).join(",")}>
                [{(p.detail?.tags ?? p.tags).join("] [")}]
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="m-0 mt-6 text-sm">
        More on <a href={site.github}>github.com/cooptr</a>
      </p>
    </div>
  );
}
