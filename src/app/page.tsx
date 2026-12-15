import Link from "next/link";
import { PageTitle } from "@/components/PageTitle";
import { about, site } from "@/content/site";
import { getProjects } from "@/lib/github";

export default async function AboutPage() {
  const featured = (await getProjects()).slice(0, 3);

  return (
    <div className="max-w-prose">
      <PageTitle>about</PageTitle>
      <div className="prose-old">
        {about.paragraphs.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>

      <h2 className="section-heading">quick facts</h2>
      <table className="w-full border-collapse border border-rule text-sm">
        <tbody>
          {about.facts.map((f) => (
            <tr key={f.label} className="border-b border-rule last:border-b-0 even:bg-cream-light">
              <th scope="row" className="w-36 border-r border-rule px-2 py-1 text-left font-normal text-ink-muted">
                {f.label}
              </th>
              <td className="px-2 py-1">{f.value}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="section-heading">projects</h2>
      <ul className="m-0 list-none p-0">
        {featured.map((p) => (
          <li key={p.name} className="flex gap-4">
            <span className="shrink-0 text-ink-muted">{p.year}</span>
            <span>
              <Link href={`/projects#${p.name}`}>{p.name}</Link>
              <span className="text-ink-muted"> — {p.summary}</span>
            </span>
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
