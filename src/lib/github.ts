import { cacheLife, cacheTag } from "next/cache";
import { extraProjects, fallbackProjects, github, type Project } from "@/content/site";
import { describeRepo, type AiResult } from "./describe";

/*
 * Builds the project list from GitHub.
 *
 * API calls per check: 1 (repo list) + 2 per repo (languages, file tree).
 * File contents come from raw.githubusercontent.com, which doesn't count
 * against the API's 60-requests-per-hour anonymous limit. Set GITHUB_TOKEN
 * in .env.local to raise that limit to 5,000/hour (public read-only is enough).
 */

export const GITHUB_TAG = "github-projects";

const API = "https://api.github.com";
const RAW = "https://raw.githubusercontent.com";
const MAX_TAGS = 6;
const MAX_SUMMARY = 320;

type Repo = {
  name: string;
  html_url: string;
  description: string | null;
  fork: boolean;
  archived: boolean;
  created_at: string;
  pushed_at: string;
  default_branch: string;
  topics?: string[];
};

type TreeEntry = { path: string; type: "blob" | "tree" };

export type RepoReport = {
  name: string;
  url: string;
  included: boolean;
  reason?: string;
  created: string;
  pushed: string;
  year: string;
  yearSource: "created" | "override";
  summary: string;
  summarySource: "override" | "github about" | "readme" | "none";
  /** What GitHub alone would give, shown when an override replaces it. */
  githubSummary: string;
  githubSummarySource: "github about" | "readme" | "none";
  readmeUrl?: string;
  tags: { tag: string; from: string }[];
  tagsOverridden: boolean;
  filesInRepo: number;
  filesRead: string[];
  /** Gemini's version for the projects page, before overrides. */
  ai: AiResult;
  /** What the projects page shows, after overrides. */
  page: { summary: string; summarySource: string; tags: string[]; tagsSource: string };
};

export type GithubResult = {
  ok: boolean;
  error?: string;
  checkedAt: string;
  rateLimit?: { remaining: number; limit: number; resetsAt: string };
  projects: Project[];
  reports: RepoReport[];
};

/* ---- tag dictionaries ------------------------------------------------ */

const LANGUAGE_TAGS: Record<string, string> = {
  "C++": "c++", C: "c", "C#": "c#", TypeScript: "typescript", JavaScript: "javascript",
  Python: "python", Rust: "rust", Go: "go", Java: "java", Kotlin: "kotlin", Swift: "swift",
  Ruby: "ruby", PHP: "php", Lua: "lua", GLSL: "glsl", Shell: "shell", Dart: "dart",
};

const NPM_TAGS: Record<string, string> = {
  next: "next.js", react: "react", "react-native": "react native", expo: "expo", vue: "vue",
  svelte: "svelte", "@sveltejs/kit": "sveltekit", astro: "astro", express: "express",
  hono: "hono", fastify: "fastify", tailwindcss: "tailwind", vite: "vite", electron: "electron",
  three: "three.js", "socket.io": "socket.io", prisma: "prisma", "@prisma/client": "prisma",
  mongoose: "mongodb", mongodb: "mongodb", pg: "postgres", "better-sqlite3": "sqlite",
  "@anthropic-ai/sdk": "claude api", openai: "openai", "@google/genai": "gemini",
  "@google/generative-ai": "gemini", "@modelcontextprotocol/sdk": "mcp", "discord.js": "discord",
  "@types/chrome": "chrome extension",
};

const PY_TAGS: Record<string, string> = {
  requests: "requests", bs4: "beautifulsoup", aiohttp: "aiohttp", asyncio: "asyncio",
  flask: "flask", fastapi: "fastapi", django: "django", numpy: "numpy", pandas: "pandas",
  torch: "pytorch", tensorflow: "tensorflow", sklearn: "scikit-learn", selenium: "selenium",
  playwright: "playwright", matplotlib: "matplotlib", discord: "discord.py",
  openai: "openai", anthropic: "claude api", pygame: "pygame", cv2: "opencv", scrapy: "scrapy",
};

const CMAKE_TAGS: Record<string, string> = {
  glfw: "glfw", imgui: "imgui", opengl: "opengl", glad: "opengl", sdl2: "sdl", sdl3: "sdl",
  vulkan: "vulkan", eigen3: "eigen", qt5: "qt", qt6: "qt", sfml: "sfml", raylib: "raylib",
  boost: "boost", gtest: "googletest", googletest: "googletest",
};

/* ---- helpers --------------------------------------------------------- */

function apiHeaders(): HeadersInit {
  const h: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "personal-website",
  };
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}

async function api<T>(path: string, rate: { value?: GithubResult["rateLimit"] }): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: apiHeaders(), cache: "no-store" });
  const remaining = res.headers.get("x-ratelimit-remaining");
  const limit = res.headers.get("x-ratelimit-limit");
  const reset = res.headers.get("x-ratelimit-reset");
  if (remaining && limit && reset) {
    rate.value = {
      remaining: Number(remaining),
      limit: Number(limit),
      resetsAt: new Date(Number(reset) * 1000).toISOString(),
    };
  }
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub ${res.status} on ${path}: ${body.slice(0, 200)}`);
  }
  return res.json() as Promise<T>;
}

async function raw(repo: Repo, path: string): Promise<string | null> {
  const res = await fetch(
    `${RAW}/${github.user}/${repo.name}/${repo.default_branch}/${path.split("/").map(encodeURIComponent).join("/")}`,
    { cache: "no-store", headers: { "User-Agent": "personal-website" } },
  );
  return res.ok ? res.text() : null;
}

/** First real paragraph of a README: skips headings, images, badges, code and HTML. */
export function readmeSummary(md: string): string | null {
  const text = md.replace(/^﻿/, "").replace(/```[\s\S]*?```/g, "").replace(/<!--[\s\S]*?-->/g, "");
  const paragraphs = text.split(/\n\s*\n/);
  for (const para of paragraphs) {
    const lines = para
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !/^(#|!\[|<|\||>|-{3,}|={3,}|\[!\[)/.test(l) && !/^[-*+] /.test(l) && !/^\d+\. /.test(l));
    if (!lines.length) continue;
    const clean = lines
      .join(" ")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[*_`]+/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (clean.length < 25) continue;
    if (clean.length <= MAX_SUMMARY) return clean;
    const cut = clean.slice(0, MAX_SUMMARY);
    const lastStop = cut.lastIndexOf(". ");
    return lastStop > 80 ? cut.slice(0, lastStop + 1) : cut.replace(/\s+\S*$/, "") + "…";
  }
  return null;
}

const ignored = (p: string) => /(^|\/)(node_modules|dist|build|vendor|\.venv|venv|third_party)\//.test(p);

/** Detects libraries and tools from the repo's files. */
async function detectTags(repo: Repo, files: string[], filesRead: string[]) {
  const found: { tag: string; from: string }[] = [];
  const add = (tag: string, from: string) => found.push({ tag, from });
  const base = (p: string) => p.split("/").pop()!.toLowerCase();
  const read = async (p: string) => {
    filesRead.push(p);
    return raw(repo, p);
  };

  // JavaScript / TypeScript: package.json dependencies
  for (const p of files.filter((f) => base(f) === "package.json").slice(0, 5)) {
    const txt = await read(p);
    if (!txt) continue;
    try {
      const pkg = JSON.parse(txt);
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };
      for (const dep of Object.keys(deps)) if (NPM_TAGS[dep]) add(NPM_TAGS[dep], p);
    } catch {}
  }

  // Browser extensions
  for (const p of files.filter((f) => base(f) === "manifest.json").slice(0, 3)) {
    const txt = await read(p);
    if (txt && /"manifest_version"\s*:/.test(txt)) add("chrome extension", p);
  }

  // C / C++: CMake dependencies
  for (const p of files.filter((f) => base(f) === "cmakelists.txt").slice(0, 3)) {
    add("cmake", p);
    const txt = await read(p);
    if (!txt) continue;
    const names = [
      ...txt.matchAll(/FetchContent_Declare\(\s*([\w-]+)/gi),
      ...txt.matchAll(/find_package\(\s*([\w-]+)/gi),
      ...txt.matchAll(/target_link_libraries\([^)]*\)/gi),
    ].flatMap((m) => (m[1] ? [m[1]] : m[0].split(/[\s()]+/)));
    for (const n of names) {
      const key = n.toLowerCase().replace(/::.*/, "");
      if (CMAKE_TAGS[key]) add(CMAKE_TAGS[key], p);
    }
  }

  // Python: requirements, pyproject, and imports
  for (const p of files.filter((f) => ["requirements.txt", "pyproject.toml"].includes(base(f))).slice(0, 2)) {
    const txt = (await read(p))?.toLowerCase() ?? "";
    for (const [mod, tag] of Object.entries(PY_TAGS)) {
      const pkgName = mod === "bs4" ? "beautifulsoup4" : mod === "sklearn" ? "scikit-learn" : mod === "cv2" ? "opencv" : mod;
      if (new RegExp(`(^|["\\s])${pkgName}\\b`, "m").test(txt)) add(tag, p);
    }
  }
  for (const p of files.filter((f) => f.endsWith(".py")).slice(0, 12)) {
    const txt = await read(p);
    if (!txt) continue;
    for (const m of txt.matchAll(/^\s*(?:from|import)\s+([\w]+)/gm)) if (PY_TAGS[m[1]]) add(PY_TAGS[m[1]], p);
  }

  // Everything else
  const anyFile = (re: RegExp) => files.find((f) => re.test(f));
  const marker: [RegExp, string][] = [
    [/(^|\/)Dockerfile$/, "docker"],
    [/(^|\/)Cargo\.toml$/, "cargo"],
    [/(^|\/)go\.mod$/, "go modules"],
    [/^\.github\/workflows\/.+\.ya?ml$/, "github actions"],
    [/\.(glsl|vert|frag)$/, "glsl"],
    [/(^|\/)app\.json$/, "expo"],
  ];
  for (const [re, tag] of marker) {
    const hit = anyFile(re);
    if (hit) add(tag, hit);
  }
  return found;
}

async function buildRepo(repo: Repo, rate: { value?: GithubResult["rateLimit"] }): Promise<RepoReport> {
  const edit = github.overrides[repo.name] ?? {};
  const overrideYear = edit.year;
  const report: RepoReport = {
    name: repo.name,
    url: repo.html_url,
    included: true,
    created: repo.created_at,
    pushed: repo.pushed_at,
    year: overrideYear ?? repo.created_at.slice(0, 4),
    yearSource: overrideYear ? "override" : "created",
    summary: "",
    summarySource: "none",
    githubSummary: "",
    githubSummarySource: "none",
    tags: [],
    tagsOverridden: false,
    filesInRepo: 0,
    filesRead: [],
    ai: { status: "off" },
    page: { summary: "", summarySource: "none", tags: [], tagsSource: "none" },
  };

  if (github.hide.includes(repo.name)) return { ...report, included: false, reason: "listed in github.hide" };
  if (repo.fork && !github.includeForks) return { ...report, included: false, reason: "fork" };

  const [languages, tree] = await Promise.all([
    api<Record<string, number>>(`/repos/${github.user}/${repo.name}/languages`, rate),
    api<{ sha?: string; tree: TreeEntry[] }>(
      `/repos/${github.user}/${repo.name}/git/trees/${repo.default_branch}?recursive=1`,
      rate,
    ).catch(() => ({ sha: undefined, tree: [] as TreeEntry[] })),
  ]);
  const files = tree.tree.filter((e) => e.type === "blob" && !ignored(e.path)).map((e) => e.path);
  report.filesInRepo = files.length;

  // summary: override → GitHub "About" → README
  const readmePath = files.find((f) => /^readme(\.(md|markdown|txt|rst))?$/i.test(f));
  const readmeText = readmePath ? await raw(repo, readmePath) : null;
  const fromReadme = readmeText ? readmeSummary(readmeText) : null;
  if (readmePath) {
    report.filesRead.push(readmePath);
    report.readmeUrl = `${repo.html_url}/blob/${repo.default_branch}/${readmePath}`;
  }
  if (repo.description?.trim()) {
    report.githubSummary = repo.description.trim();
    report.githubSummarySource = "github about";
  } else if (fromReadme) {
    report.githubSummary = fromReadme;
    report.githubSummarySource = "readme";
  }
  if (edit.summary) {
    report.summary = edit.summary;
    report.summarySource = "override";
  } else {
    report.summary = report.githubSummary;
    report.summarySource = report.githubSummarySource;
  }

  // tags: topics → main languages (≥10% of code) → detected from files
  const tags: { tag: string; from: string }[] = (repo.topics ?? []).map((t) => ({ tag: t, from: "github topics" }));
  const total = Object.values(languages).reduce((a, b) => a + b, 0) || 1;
  for (const [lang, bytes] of Object.entries(languages)) {
    if (bytes / total >= 0.1) tags.push({ tag: LANGUAGE_TAGS[lang] ?? lang.toLowerCase(), from: `languages (${Math.round((bytes / total) * 100)}%)` });
  }
  tags.push(...(await detectTags(repo, files, report.filesRead)));
  const seen = new Set<string>();
  const detected = tags.filter((t) => !seen.has(t.tag) && seen.add(t.tag));
  if (edit.tags) {
    report.tags = edit.tags.map((tag) => ({ tag, from: "override" }));
    report.tagsOverridden = true;
  } else {
    const removed = new Set(edit.removeTags ?? []);
    report.tags = detected.filter((t) => !removed.has(t.tag));
    report.tagsOverridden = removed.size > 0;
  }

  // projects page: override → Gemini → the GitHub version above
  report.ai = tree.sha
    ? await describeRepo(
        {
          name: repo.name,
          about: repo.description,
          topics: repo.topics ?? [],
          created: repo.created_at,
          languages,
          files,
          readme: readmePath && readmeText ? { path: readmePath, text: readmeText } : null,
          rawBase: `${RAW}/${github.user}/${repo.name}/${repo.default_branch}`,
        },
        tree.sha,
      )
    : { status: "error", error: "Couldn't read the repo's files." };
  const ai = "value" in report.ai ? report.ai.value : null;
  const removed = new Set(edit.removeTags ?? []);
  report.page = {
    summary: edit.summary ?? ai?.summary ?? report.summary,
    summarySource: edit.summary ? "override" : ai ? "gemini" : report.summarySource,
    tags: edit.tags ?? (ai ? ai.tags.filter((t) => !removed.has(t)) : report.tags.map((t) => t.tag)),
    tagsSource: edit.tags ? "override" : ai ? (removed.size ? "gemini, minus removeTags" : "gemini") : "detected",
  };
  return report;
}

function order(reports: RepoReport[]): RepoReport[] {
  const pinned = github.pinned.map((n) => reports.find((r) => r.name === n)).filter((r): r is RepoReport => !!r);
  const rest = reports.filter((r) => !github.pinned.includes(r.name)).sort((a, b) => b.created.localeCompare(a.created));
  return [...pinned, ...rest];
}

/** Cached for an hour; force a refresh with updateTag(GITHUB_TAG). */
export async function getGithubProjects(): Promise<GithubResult> {
  "use cache";
  cacheTag(GITHUB_TAG);

  const rate: { value?: GithubResult["rateLimit"] } = {};
  const checkedAt = new Date().toISOString();
  try {
    const repos = await api<Repo[]>(`/users/${github.user}/repos?per_page=100&type=owner`, rate);
    const reports = order(await Promise.all(repos.map((r) => buildRepo(r, rate))));
    const projects: Project[] = reports
      .filter((r) => r.included)
      .map((r) => ({
        name: r.name,
        year: r.year,
        summary: r.summary,
        tags: r.tags.slice(0, MAX_TAGS).map((t) => t.tag),
        href: r.url,
        detail: { summary: r.page.summary, tags: r.page.tags.slice(0, MAX_TAGS) },
      }));
    cacheLife("hours");
    return { ok: true, checkedAt, rateLimit: rate.value, projects: [...projects, ...extraProjects], reports };
  } catch (e) {
    // Don't hold on to a failure for long: try GitHub again within minutes.
    cacheLife("minutes");
    return {
      ok: false,
      error: e instanceof Error ? e.message : String(e),
      checkedAt,
      rateLimit: rate.value,
      projects: [...fallbackProjects, ...extraProjects],
      reports: [],
    };
  }
}

export async function getProjects(): Promise<Project[]> {
  return (await getGithubProjects()).projects;
}
