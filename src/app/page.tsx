import Link from "next/link";
import { PageTitle } from "@/components/PageTitle";
import { about, fallbackProjects, site } from "@/content/site";
import { getProjects } from "@/lib/github";

export default async function AboutPage() {
  const projects = await getProjects();
  // Hand-picked in site.ts. Falls back to the saved copy if GitHub is down.
  const featured = about.featured
    .map((name) => projects.find((p) => p.name === name) ?? fallbackProjects.find((p) => p.name === name))
    .filter((p) => p !== undefined);

  return (
    <div className="max-w-prose">
      <PageTitle>about</PageTitle>
      <div className="prose-old">
        {about.paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>

      <h2 className="section-heading">projects</h2>
      <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-3">
        {featured.map((p) => (
          <li key={p.name} className="flex" data-featured={p.name}>
            <a
              href={p.href ?? `/projects#${p.name}`}
              className="group flex w-full flex-col border border-rule bg-cream text-ink no-underline hover:bg-cream-light hover:text-ink"
            >
              <div className="flex items-baseline justify-between gap-2 border-b border-rule bg-cream-light px-2 py-1 group-hover:bg-olive-dark group-hover:text-cream">
                <span className="truncate font-bold">{p.name}</span>
                <span className="shrink-0 text-xs opacity-80">{p.year}</span>
              </div>
              <div className="flex flex-1 flex-col px-2 py-2">
                <p className="m-0 line-clamp-4 text-sm">{p.summary}</p>
                <p className="m-0 mt-auto pt-2 text-xs text-ink-muted">
                  [{p.tags.slice(0, 3).join("] [")}]
                </p>
              </div>
            </a>
          </li>
        ))}
      </ul>
      <Link
        href="/projects"
        className="mt-4 inline-block border border-olive-dark bg-olive-dark px-3 py-1 font-bold text-cream no-underline hover:bg-olive hover:text-cream"
      >
        view all projects &gt;
      </Link>

      <h2 className="section-heading">contact</h2>
      <p className="m-0">
        Email me at <a href={`mailto:${site.email}`}>{site.email}</a>, or find my code on{" "}
        <a href={site.github}>github.com/cooptr</a>.
      </p>
    </div>
  );
}
