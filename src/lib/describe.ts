import { ApiError, GoogleGenAI } from "@google/genai";
import { cacheLife, cacheTag } from "next/cache";

/*
 * Writes the projects-page description and tags for a repo with Gemini
 * (free tier), from its README, language mix, file list and a sample of its
 * files.
 *
 * Results are cached with "use cache: remote", keyed by the repo's file-tree
 * hash, so Gemini is only called again when the repo's files change (or when
 * AI_MODEL / PROMPT_VERSION below change). The /dev/github page has a button
 * to rewrite them all.
 */

/** Override with GEMINI_MODEL, e.g. "gemini-3.5-flash-lite" if you hit limits. */
export const AI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
/** Bump to rewrite every description, e.g. after changing the prompt. */
const PROMPT_VERSION = 1;
export const AI_TAG = "ai-descriptions";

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
  /** Base URL for raw file contents, e.g. https://raw.githubusercontent.com/user/repo/main */
  rawBase: string;
};

export type AiDescription = {
  summary: string;
  tags: string[];
  model: string;
  generatedAt: string;
  filesSent: string[];
};

export type AiResult =
  | { status: "ok"; value: AiDescription }
  | { status: "off" | "error"; error?: string };

export function aiEnabled() {
  return Boolean(process.env.GEMINI_API_KEY);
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

async function readRaw(repo: RepoInput, path: string) {
  const res = await fetch(`${repo.rawBase}/${path.split("/").map(encodeURIComponent).join("/")}`, {
    cache: "no-store",
    headers: { "User-Agent": "personal-website" },
  });
  return res.ok ? res.text() : null;
}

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
    const text = await readRaw(repo, p);
    if (!text) continue;
    sent.push(p);
    parts.push(`<file path="${p}">\n${clip(text, FILE_MAX)}\n</file>`);
  }

  let budget = SOURCE_TOTAL;
  for (const p of pickSources(repo.files)) {
    if (budget <= 0) break;
    const text = await readRaw(repo, p);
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

type Generated = { ok: true; value: AiDescription } | { ok: false; error: string };

/**
 * Cached in the shared remote cache. The arguments are the cache key, so a
 * new tree hash (any change to the repo's files) means a new call.
 */
async function generate(repo: RepoInput, treeSha: string, model: string, promptVersion: number): Promise<Generated> {
  "use cache: remote";
  cacheTag(AI_TAG);
  void treeSha;
  void promptVersion;

  try {
    const { prompt, sent } = await buildPrompt(repo);
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const res = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction: SYSTEM,
        responseMimeType: "application/json",
        responseJsonSchema: SCHEMA,
      },
    });
    const text = res.text;
    if (!text) throw new Error(`Empty answer (finish reason: ${res.candidates?.[0]?.finishReason ?? "unknown"}).`);
    const parsed = JSON.parse(text) as { summary: string; tags: string[] };

    cacheLife("max");
    return {
      ok: true,
      value: {
        summary: parsed.summary.trim(),
        tags: [...new Set(parsed.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 6),
        model,
        generatedAt: new Date().toISOString(),
        filesSent: sent,
      },
    };
  } catch (e) {
    // Don't keep a failure around: try again within minutes.
    cacheLife("minutes");
    let error = e instanceof Error ? e.message : String(e);
    if (e instanceof ApiError) {
      if (e.status === 429) error = "Gemini free-tier limit reached; will retry on a later check.";
      else if (e.status === 400 || e.status === 403) error = `Gemini rejected the request (${e.status}): ${e.message}`;
      else error = `Gemini API error ${e.status}: ${e.message}`;
    }
    return { ok: false, error };
  }
}

export async function describeRepo(repo: RepoInput, treeSha: string): Promise<AiResult> {
  if (!aiEnabled()) return { status: "off" };
  const r = await generate(repo, treeSha, AI_MODEL, PROMPT_VERSION);
  return r.ok ? { status: "ok", value: r.value } : { status: "error", error: r.error };
}
