/*
 * Writes Gemini descriptions for the projects page into
 * src/content/ai-descriptions.json.
 *
 * Runs hourly in GitHub Actions (.github/workflows/describe-projects.yml).
 * A repo is only sent to Gemini when its files changed since its saved
 * description (its git tree hash differs), or with --force.
 *
 *   GEMINI_API_KEY=... npx tsx scripts/describe-projects.ts [--force] [repo ...]
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { github } from "../src/content/site";
import { AI_MODEL, FALLBACK_MODEL, PROMPT_VERSION, describeRepo } from "../src/lib/describe";
import type { AiDescriptionFile } from "../src/lib/aiDescriptions";
import { contentHash } from "../src/lib/contentHash";

const FILE = path.join(process.cwd(), "src/content/ai-descriptions.json");
const API = "https://api.github.com";
const RAW = "https://raw.githubusercontent.com";

type Repo = {
  name: string;
  description: string | null;
  fork: boolean;
  created_at: string;
  default_branch: string;
  topics?: string[];
};

async function api<T>(p: string): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "personal-website",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const res = await fetch(`${API}${p}`, { headers });
  if (!res.ok) throw new Error(`GitHub ${res.status} on ${p}: ${(await res.text()).slice(0, 200)}`);
  return res.json() as Promise<T>;
}

const ignored = (p: string) => /(^|\/)(node_modules|dist|build|vendor|\.venv|venv|third_party)\//.test(p);

async function main() {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set.");
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const only = args.filter((a) => !a.startsWith("--"));

  const saved: AiDescriptionFile = JSON.parse(await readFile(FILE, "utf8").catch(() => "{}"));
  const next: AiDescriptionFile = {};
  const repos = (await api<Repo[]>(`/users/${github.user}/repos?per_page=100&type=owner`)).filter(
    (r) => !github.hide.includes(r.name) && (github.includeForks || !r.fork),
  );

  let changed = false;
  let failures = 0;
  for (const repo of repos) {
    const tree = await api<{ sha: string; tree: { path: string; type: string; sha?: string }[] }>(
      `/repos/${github.user}/${repo.name}/git/trees/${repo.default_branch}?recursive=1`,
    ).catch(() => null);
    const old = saved[repo.name];
    if (!tree) {
      console.log(`- ${repo.name}: can't read files (empty repo?), skipped`);
      if (old) next[repo.name] = old;
      continue;
    }
    const hash = await contentHash(tree.tree);
    // Naming repos on the command line rewrites just those.
    const wanted = only.length === 0 || only.includes(repo.name);
    const upToDate = old && old.treeSha === hash && old.promptVersion === PROMPT_VERSION && [AI_MODEL, FALLBACK_MODEL].includes(old.model);
    if (!wanted || (upToDate && !force && only.length === 0)) {
      if (wanted) console.log(`- ${repo.name}: unchanged`);
      if (old) next[repo.name] = old;
      continue;
    }

    const files = tree.tree.filter((e) => e.type === "blob" && !ignored(e.path)).map((e) => e.path);
    const languages = await api<Record<string, number>>(`/repos/${github.user}/${repo.name}/languages`);
    const rawBase = `${RAW}/${github.user}/${repo.name}/${repo.default_branch}`;
    const readmePath = files.find((f) => /^readme(\.(md|markdown|txt|rst))?$/i.test(f));
    const readmeText = readmePath
      ? await fetch(`${rawBase}/${readmePath}`).then((r) => (r.ok ? r.text() : null))
      : null;

    try {
      const value = await describeRepo({
        name: repo.name,
        about: repo.description,
        topics: repo.topics ?? [],
        created: repo.created_at,
        languages,
        files,
        readme: readmePath && readmeText ? { path: readmePath, text: readmeText } : null,
        rawBase,
      });
      next[repo.name] = { ...value, treeSha: hash, promptVersion: PROMPT_VERSION };
      changed = true;
      console.log(`✓ ${repo.name}: ${value.summary}`);
    } catch (e) {
      failures++;
      const msg = e instanceof Error ? e.message : String(e);
      console.log(`✗ ${repo.name}: ${msg}`);
      // Shows as a yellow warning on the run's page in GitHub Actions.
      if (process.env.GITHUB_ACTIONS) console.log(`::warning title=${repo.name} not described::${msg}`);
      if (old) next[repo.name] = old; // keep the last good one
    }
  }

  // Drop repos that were deleted or hidden.
  if (Object.keys(saved).some((k) => !(k in next))) changed = true;

  if (changed) {
    await writeFile(FILE, JSON.stringify(next, null, 2) + "\n");
    console.log(`wrote ${path.relative(process.cwd(), FILE)}`);
  } else {
    console.log("nothing to update");
  }
  if (failures && !changed) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
