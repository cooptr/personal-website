import type { Metadata } from "next";
import { PageTitle } from "@/components/PageTitle";
import { about, site } from "@/content/site";

export const metadata: Metadata = { title: "about" };

export default function AboutPage() {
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

      <h2 className="section-heading">contact</h2>
      <p className="m-0">
        The best way to reach me is by email: <a href={`mailto:${site.email}`}>{site.email}</a>
      </p>
    </div>
  );
}
