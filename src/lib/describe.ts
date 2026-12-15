import Anthropic from "@anthropic-ai/sdk";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

/*
 * Writes the projects-page description and tags for a repo with Claude,
 * from its README, language mix, file list and a sample of its files.
 *
 * Results are saved to .data/ai-descriptions.json, keyed by the repo's
 * file-tree hash. Claude is only called again when the repo's files change
 * (any push that changes content), or when PROMPT_VERSION below is bumped.
 * Delete the file (or one entry in it) to force a rewrite.
 */

export const AI_MODEL = "claude-opus-5-5";
/** Bump to rewrite every description, e.g. after changing the prompt. */
const PROMPT_VERSION = 1;

const STORE = path.join(process.cwd(), ".data", "ai-descriptions.json");

/* Budgets for what gets sent per repo (characters). */
const README_MAX = 20_000;
const FILE_MAX = 6_000;
const SOURCE_TOTAL = 48_000;
const TREE_MAX = 300;

export type RepoInput = {
  name: string;
  about: string | null;
  topics: string[];
  created: string;
  languages: Record<string, number>;
  files: string[];
  readme: { path: string; text: string } | null;
  read: (path: string) => Promise<string | null>;
};

export type AiDescription = {
  summary: string;
  tags: string[];
  model: string;
  generatedAt: string;
  filesSent: string[];
};

export type AiResult =
  | { status: "fresh" | "saved"; value: AiDescription; error?: string }
  | { status: "off" | "error"; error?: string };

type Store = Record<string, AiDescription & { key: string }>;

/* ---- the saved results ------------------------------------------------ */

async function loadStore(): Promise<Store> {
  try {
    return JSON.parse(await readFile(STORE, "utf8")) as Store;
  } catch {
    return {};
  }
}

// Serialize writes: several repos finish at about the same time.
let writing: Promise<unknown> = Promise.resolve();
function saveEntry(name: string, entry: AiDescription & { key: string }) {
  writing = writing.then(async () => {
    const store = await loadStore();
    store[name] = entry;
    await mkdir(path.dirname(STORE), { recursive: true });
    await writeFile(STORE, JSON.stringify(store, null, 2) + "\n");
  });
  return writing;
}

/* ---- picking what to send --------------------------------------------- */

const MANIFESTS = /(^|\/)(package\.json|requirements\.txt|pyproject\.toml|CMakeLists\.txt|Cargo\.toml|go\.mod|manifest\.json|Dockerfile)$/i;
const SOURCE = /\.(ts|tsx|js|jsx|mjs|py|cpp|cc|cxx|c|h|hpp|rs|go|java|kt|swift|rb|lua|glsl|vert|frag|cs|php|dart|vue|svelte)$/i;
const SKIP = /(\.min\.|\.d\.ts$|(^|\/)(tests?|__tests__|spec|examples?|docs?|scripts?)\/|\.(test|spec)\.|lock)/i;
const ENTRY = /(^|\/)(main|index|app|server|cli|background|content|popup|scraper|viewer)\.[a-z]+$/i;

function pickSources(files: string[]): string[] {
  const depth = (f: string) => f.split("/").length;
  return files
    .filter((f) => SOURCE.test(f) && !SKIP.test(f))
    .sort((a, b) => Number(ENTRY.test(b)) - Number(ENTRY.test(a)) || depth(a) - depth(b) || a.localeCompare(b));
}

const clip = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max)}\n… [cut: ${text.length - max} more characters]`;

async function buildPrompt(repo: RepoInput) {
  const sent: string[] = [];
  const parts: string[] = [];

  const total = Object.values(repo.languages).reduce((a, b) => a + b, 0) || 1;
  const langs = Object.entries(repo.languages)
    .sort((a, b) => b[1] - a[1])
    .map(([l, b]) => `${l} ${((b / total) * 100).toFixed(1)}%`)
    .join(", ");

  parts.push(
    `<repo name="${repo.name}" created="${repo.created.slice(0, 10)}">`,
    `GitHub "About" text: ${repo.about?.trim() || "(none)"}`,
    `GitHub topics: ${repo.topics.join(", ") || "(none)"}`,
    `Language composition (by bytes): ${langs || "(unknown)"}`,
    `</repo>`,
    `<file_tree count="${repo.files.length}">\n${repo.files.slice(0, TREE_MAX).join("\n")}${
      repo.files.length > TREE_MAX ? `\n… and ${repo.files.length - TREE_MAX} more` : ""
    }\n</file_tree>`,
  );

  if (repo.readme) {
    sent.push(repo.readme.path);
    parts.push(`<file path="${repo.readme.path}">\n${clip(repo.readme.text, README_MAX)}\n</file>`);
  }

  for (const p of repo.files.filter((f) => MANIFESTS.test(f)).slice(0, 6)) {
    const text = await repo.read(p);
    if (!text) continue;
    sent.push(p);
    parts.push(`<file path="${p}">\n${clip(text, FILE_MAX)}\n</file>`);
  }

  let budget = SOURCE_TOTAL;
  for (const p of pickSources(repo.files)) {
    if (budget <= 0) break;
    const text = await repo.read(p);
    if (!text) continue;
    const chunk = clip(text, Math.min(FILE_MAX, budget));
    budget -= chunk.length;
    sent.push(p);
    parts.push(`<file path="${p}">\n${chunk}\n</file>`);
  }

  return { prompt: parts.join("\n\n"), sent };
}

/* ---- the call ---------------------------------------------------------- */

const SYSTEM = `You write the project entries for a student developer's portfolio website. The site is plain and minimal, in an old-web style. Each entry has a short description and a few tags.

You will get one GitHub repository: its About text, topics, language composition, file tree, README, manifest files and a sample of source files.

Description:
- 1 to 3 sentences, at most 300 characters.
- Say what the project is and does, then the most interesting technical detail you can see in the code (an algorithm, architecture, notable technique). Be concrete and specific to this repo.
- Plain, factual and modest. No marketing words ("powerful", "seamless", "robust", "cutting-edge"), no first person, no emoji, and don't start with the repo name.
- Only state what the files support. If the repo is small or unfinished, describe what is there.

Tags:
- 3 to 6 short lowercase tags for languages, frameworks, libraries, platforms or tools actually used (for example "c++", "opengl", "react", "chrome extension", "python", "beautifulsoup").
- Most important first. No generic tags like "code", "project", "software" or "app".`;

const SCHEMA = {
  type: "object",
  properties: {
    summary: { type: "string" },
    tags: { type: "array", items: { type: "string" } },
  },
  required: ["summary", "tags"],
  additionalProperties: false,
};

export function aiEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

/**
 * Returns Claude's description for a repo. Uses the saved one when the repo's
 * files haven't changed since it was written, so most checks make no call.
 */
export async function describeRepo(repo: RepoInput, treeSha: string): Promise<AiResult> {
  const key = `${treeSha}:v${PROMPT_VERSION}`;
  const saved = (await loadStore())[repo.name];
  if (saved?.key === key) return { status: "saved", value: saved };
  if (!aiEnabled()) return { status: "off" };

  try {
    const { prompt, sent } = await buildPrompt(repo);
    const client = new Anthropic();
    const res = await client.beta.messages.create({
      model: AI_MODEL,
      max_tokens: 16000,
      // If a safety classifier declines, the API retries on its recommended fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: "user", content: prompt }],
    });

    if (res.stop_reason === "refusal") throw new Error("Claude declined to describe this repo.");
    if (res.stop_reason === "max_tokens") throw new Error("Claude's answer was cut off (max_tokens).");
    const text = res.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
    const parsed = JSON.parse(text) as { summary: string; tags: string[] };

    const value: AiDescription = {
      summary: parsed.summary.trim(),
      tags: [...new Set(parsed.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 6),
      model: res.model,
      generatedAt: new Date().toISOString(),
      filesSent: sent,
    };
    // A read-only disk (some hosts) just means it gets rewritten next time.
    await saveEntry(repo.name, { ...value, key }).catch(() => {});
    return { status: "fresh", value };
  } catch (e) {
    let error = e instanceof Error ? e.message : String(e);
    if (e instanceof Anthropic.AuthenticationError) error = "ANTHROPIC_API_KEY was rejected.";
    else if (e instanceof Anthropic.RateLimitError) error = "Rate limited by the Claude API; will retry next check.";
    else if (e instanceof Anthropic.APIError) error = `Claude API error ${e.status}: ${e.message}`;
    // Keep showing the last good description if there is one.
    return saved ? { status: "saved", value: saved, error } : { status: "error", error };
  }
}
