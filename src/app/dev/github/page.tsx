import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageTitle } from "@/components/PageTitle";
import { getGithubProjects } from "@/lib/github";
import { github } from "@/content/site";
import { forceGithubCheck } from "./actions";

export const metadata: Metadata = { title: "dev · github", robots: { index: false } };

const time = (iso: string) => iso.replace("T", " ").slice(0, 19) + " UTC";

export default async function DevGithubPage() {
  if (process.env.NODE_ENV !== "development") notFound();
  const data = await getGithubProjects();

  return (
    <div>
      <PageTitle sub="development only — not available on the built site">dev / github</PageTitle>

      <form action={forceGithubCheck} className="mb-6 flex flex-wrap items-center gap-4">
        <button
          type="submit"
          className="cursor-pointer border border-olive-dark bg-olive-dark px-3 py-1 font-bold text-cream hover:bg-olive"
        >
          force check github
        </button>
        <span className="text-sm text-ink-muted">clears the 1-hour cache and fetches github.com/{github.user} now</span>
      </form>

      <table className="mb-6 w-full border-collapse border border-rule text-sm">
        <tbody>
          {[
            ["status", data.ok ? "ok" : `error — showing fallback projects`],
            ["last checked", time(data.checkedAt)],
            [
              "api rate limit",
              data.rateLimit
                ? `${data.rateLimit.remaining} / ${data.rateLimit.limit} left, resets ${time(data.rateLimit.resetsAt)}`
                : "unknown",
            ],
            ["auth", process.env.GITHUB_TOKEN ? "GITHUB_TOKEN set" : "anonymous (60 requests/hour)"],
            ["projects shown", String(data.projects.length)],
          ].map(([k, v]) => (
            <tr key={k} className="border-b border-rule last:border-b-0 even:bg-cream-light">
              <th scope="row" className="w-40 border-r border-rule px-2 py-1 text-left font-normal text-ink-muted">
                {k}
              </th>
              <td className="px-2 py-1">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {data.error && (
        <pre className="mb-6 overflow-x-auto border border-rule bg-cream-light p-2 text-xs whitespace-pre-wrap">{data.error}</pre>
      )}

      <h2 className="section-heading">repos</h2>
      <ul className="m-0 flex list-none flex-col gap-4 p-0">
        {data.reports.map((r) => (
          <li key={r.name} className={`border border-rule ${r.included ? "" : "opacity-60"}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule bg-cream-light px-3 py-1">
              <a href={r.url} className="font-bold">
                {r.name}
              </a>
              <span className="text-xs text-ink-muted">
                {r.included ? "shown" : `hidden: ${r.reason}`} · created {r.created.slice(0, 10)} · pushed{" "}
                {r.pushed.slice(0, 10)}
              </span>
            </div>
            {r.included && (
              <dl className="m-0 grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1 px-3 py-2 text-sm">
                <dt className="text-ink-muted">year</dt>
                <dd className="m-0">
                  {r.year} <span className="text-ink-muted">({r.yearSource})</span>
                </dd>
                <dt className="text-ink-muted">summary</dt>
                <dd className="m-0">
                  {r.summary || <em>none</em>} <span className="text-ink-muted">({r.summarySource})</span>
                </dd>
                <dt className="text-ink-muted">tags</dt>
                <dd className="m-0">
                  {r.tags.map((t, i) => (
                    <span key={t.tag} className={i >= 6 ? "text-ink-muted line-through" : ""} title={t.from}>
                      [{t.tag}]{" "}
                    </span>
                  ))}
                  <span className="block text-xs text-ink-muted">hover a tag to see where it came from; struck-through tags are past the 6-tag limit</span>
                </dd>
                <dt className="text-ink-muted">files</dt>
                <dd className="m-0">
                  {r.filesInRepo} in repo, {r.filesRead.length} read
                  <details className="text-xs text-ink-muted">
                    <summary className="cursor-pointer">files read</summary>
                    {r.filesRead.join(", ") || "none"}
                  </details>
                </dd>
              </dl>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
