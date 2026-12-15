import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { Suspense } from "react";
import { checkDevAccess } from "@/lib/devAccess";
import { PageTitle } from "@/components/PageTitle";
import { getGithubProjects } from "@/lib/github";
import { AI_MODEL, aiEnabled } from "@/lib/describe";
import { github } from "@/content/site";
import { forceGithubCheck, rewriteDescriptions } from "./actions";
import { CopyButton } from "./CopyButton";
import type { RepoReport } from "@/lib/github";

export const metadata: Metadata = { title: "dev · github", robots: { index: false } };

/** The text to paste into github.overrides in src/content/site.ts. */
function overrideSnippet(r: RepoReport) {
  const tags = r.page.tags.slice(0, 6).map((t) => JSON.stringify(t)).join(", ");
  return `${JSON.stringify(r.name)}: {\n  summary: ${JSON.stringify(r.page.summary)},\n  tags: [${tags}],\n},`;
}

function aiStatus(r: RepoReport) {
  switch (r.ai.status) {
    case "ok":
      return `written ${time(r.ai.value.generatedAt)} by ${r.ai.value.model}; reused until the repo's files change`;
    case "off":
      return "off — set GEMINI_API_KEY";
    case "error":
      return `failed: ${r.ai.error}`;
  }
}

const time = (iso: string) => iso.replace("T", " ").slice(0, 19) + " UTC";

export default function DevGithubPage() {
  // Rendered per request (never prerendered), so the access check below
  // always sees the live environment and the visitor's credentials.
  return (
    <Suspense fallback={<p className="m-0 text-ink-muted">loading…</p>}>
      <DevGithub />
    </Suspense>
  );
}

async function DevGithub() {
  // The proxy already checked this; checking again keeps the page safe even
  // if the proxy's matcher ever changes.
  const access = await checkDevAccess((await headers()).get("authorization"));
  if (access !== "allowed") notFound();
  const data = await getGithubProjects();

  return (
    <div>
      <PageTitle
        sub={
          process.env.DEV_TOOLS_PASSWORD
            ? "private — password protected"
            : "development only — not available on the built site"
        }
      >
        dev / github
      </PageTitle>

      <form action={forceGithubCheck} className="mb-6 flex flex-wrap items-center gap-4">
        <button
          type="submit"
          className="cursor-pointer border border-olive-dark bg-olive-dark px-3 py-1 font-bold text-cream hover:bg-olive"
        >
          force check github
        </button>
        <span className="text-sm text-ink-muted">clears the 1-hour cache and fetches github.com/{github.user} now</span>
      </form>
      <form action={rewriteDescriptions} className="mb-6 flex flex-wrap items-center gap-4">
        <button
          type="submit"
          className="cursor-pointer border border-olive-dark bg-cream-light px-3 py-1 font-bold text-olive-dark hover:bg-cream-dark"
        >
          rewrite descriptions
        </button>
        <span className="text-sm text-ink-muted">asks gemini again for every repo, even unchanged ones</span>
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
            [
              "gemini",
              aiEnabled()
                ? `on — ${AI_MODEL} (free tier), only called for repos whose files changed`
                : "off — set GEMINI_API_KEY",
            ],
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
              <dl className="m-0 grid grid-cols-[8rem_minmax(0,1fr)] gap-x-3 gap-y-1 px-3 py-2 text-sm">
                <dt className="text-ink-muted">year</dt>
                <dd className="m-0">
                  {r.year} <span className="text-ink-muted">({r.yearSource})</span>
                </dd>
                <dt className="text-ink-muted">projects page</dt>
                <dd className="m-0">
                  {r.page.summary || <em>none</em>} <span className="text-ink-muted">({r.page.summarySource})</span>
                  <span className="block">
                    {r.page.tags.slice(0, 6).map((t) => `[${t}]`).join(" ")}{" "}
                    <span className="text-ink-muted">({r.page.tagsSource})</span>
                  </span>
                  {r.page.summarySource === "override" && "value" in r.ai && (
                    <span className="mt-1 block text-xs text-ink-muted">gemini says: {r.ai.value.summary}</span>
                  )}
                  <span className="mt-1 block text-xs text-ink-muted">gemini: {aiStatus(r)}</span>
                  {"value" in r.ai && (
                    <details className="text-xs text-ink-muted">
                      <summary className="cursor-pointer">files sent to gemini ({r.ai.value.filesSent.length})</summary>
                      {r.ai.value.filesSent.join(", ")}
                    </details>
                  )}
                </dd>
                <dt className="text-ink-muted">about page</dt>
                <dd className="m-0">
                  {r.summary || <em>none</em>} <span className="text-ink-muted">({r.summarySource})</span>
                  {r.summarySource === "override" && (
                    <span className="mt-1 block text-xs text-ink-muted">
                      github says ({r.githubSummarySource}): {r.githubSummary || "nothing yet"}
                    </span>
                  )}
                </dd>
                <dt className="text-ink-muted">about tags</dt>
                <dd className="m-0">
                  {r.tags.map((t, i) => (
                    <span key={t.tag} className={i >= 6 ? "text-ink-muted line-through" : ""} title={t.from}>
                      [{t.tag}]{" "}
                    </span>
                  ))}
                  {r.tagsOverridden && <span className="text-ink-muted">(override)</span>}
                  <span className="block text-xs text-ink-muted">hover a tag to see where it came from; struck-through tags are past the 6-tag limit</span>
                </dd>
                <dt className="text-ink-muted">fix it</dt>
                <dd className="m-0 text-sm">
                  <span className="block">
                    on github: <a href={r.url}>edit About</a> (gear icon next to “About”)
                    {r.readmeUrl ? (
                      <>
                        {" "}· <a href={r.readmeUrl}>README</a>
                      </>
                    ) : (
                      " · no README yet"
                    )}
                  </span>
                  <span className="block">
                    or by hand: paste into <code>github.overrides</code> in src/content/site.ts and edit (wins on both pages)
                  </span>
                  <span className="mt-1 flex items-start gap-2">
                    <pre className="m-0 min-w-0 flex-1 border border-rule bg-cream-light p-2 text-xs break-words whitespace-pre-wrap">{overrideSnippet(r)}</pre>
                    <CopyButton text={overrideSnippet(r)} />
                  </span>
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
