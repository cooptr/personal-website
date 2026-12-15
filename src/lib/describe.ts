import { ApiError, GoogleGenAI } from "@google/genai";

/*
 * Writes the projects-page description and tags for a repo with Gemini
 * (free tier), from its README, language mix, file list and a sample of its
 * files.
 *
 * This never runs inside the website: Next.js gives each cached render about
 * 54 seconds, and Gemini can take longer. Instead scripts/describe-projects.ts
 * runs it hourly in GitHub Actions and commits the results to
 * src/content/ai-descriptions.json, which the site reads.
 */

/** Override with GEMINI_MODEL, e.g. "gemini-3.5-flash-lite" if you hit limits. */
export const AI_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
/** Bump to rewrite every description, e.g. after changing the prompt. */
export const PROMPT_VERSION = 1;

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

  const manifests = repo.files.filter((f) => MANIFESTS.test(f)).slice(0, 6);
  const manifestTexts = await Promise.all(manifests.map((p) => readRaw(repo, p)));
  for (const [i, p] of manifests.entries()) {
    const text = manifestTexts[i];
    if (!text) continue;
    sent.push(p);
    parts.push(`<file path="${p}">\n${clip(text, FILE_MAX)}\n</file>`);
  }

  // Fetch candidates in parallel, then fill the budget in priority order.
  const candidates = pickSources(repo.files).slice(0, 24);
  const texts = await Promise.all(candidates.map((p) => readRaw(repo, p)));
  let budget = SOURCE_TOTAL;
  for (const [i, p] of candidates.entries()) {
    const text = texts[i];
    if (budget <= 0) break;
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

/** Tried when the main model is overloaded or rate-limited. */
export const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash-lite";

/** Overloaded (503), rate-limited (429) and server errors are worth retrying. */
const retryable = (e: unknown) => e instanceof ApiError && (e.status === 429 || e.status >= 500);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function readable(e: unknown) {
  if (e instanceof ApiError) {
    if (e.status === 429) return "Gemini free-tier limit reached";
    if (e.status === 503) return "Gemini is overloaded (503)";
    return `Gemini API error ${e.status}: ${e.message}`;
  }
  return e instanceof Error ? e.message : String(e);
}

/**
 * Asks Gemini for a description. Free-tier models are often briefly
 * overloaded, so each model gets a few tries with growing waits, then the
 * lighter fallback model gets the same. Throws if all of them fail.
 */
export async function describeRepo(repo: RepoInput): Promise<AiDescription> {
  const { prompt, sent } = await buildPrompt(repo);
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const errors: string[] = [];

  for (const model of [...new Set([AI_MODEL, FALLBACK_MODEL])]) {
    for (const wait of [0, 15_000, 45_000]) {
      if (wait) await sleep(wait);
      try {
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
        return {
          summary: parsed.summary.trim(),
          tags: [...new Set(parsed.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 6),
          model,
          generatedAt: new Date().toISOString(),
          filesSent: sent,
        };
      } catch (e) {
        errors.push(`${model}: ${readable(e)}`);
        if (!retryable(e)) break; // e.g. a bad answer: try the next model instead
      }
    }
  }
  throw new Error(errors.join("; "));
}
