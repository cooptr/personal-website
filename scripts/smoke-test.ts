/*
 * Checks that the site works as intended. Runs in CI after every push
 * (.github/workflows/ci.yml) and can be pointed at the live site:
 *
 *   npx tsx scripts/smoke-test.ts                       # http://localhost:3000
 *   npx tsx scripts/smoke-test.ts https://cooperlew.vercel.app
 *
 * Errors fail the run; warnings are printed but don't.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { about, github, site } from "../src/content/site";
import type { AiDescriptionFile } from "../src/lib/aiDescriptions";

const BASE = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const errors: string[] = [];
const warnings: string[] = [];
const error = (m: string) => errors.push(m);
const warn = (m: string) => warnings.push(m);

async function get(p: string, init?: RequestInit) {
  const res = await fetch(`${BASE}${p}`, { redirect: "manual", ...init });
  return { status: res.status, html: await res.text(), headers: res.headers };
}

const decode = (s: string) =>
  s
    .replace(/<!-- -->/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();

async function checkAbout() {
  const { status, html } = await get("/");
  if (status !== 200) return error(`/ returned ${status}`);
  if (!html.includes(site.name)) error(`/ doesn't show the name "${site.name}"`);
  if (!html.includes('href="/projects"')) error("/ has no link to /projects");

  const featured = [...html.matchAll(/data-featured="([^"]+)"/g)].map((m) => m[1]);
  const expected = about.featured;
  if (featured.join() !== expected.join())
    error(`about cards are [${featured.join(", ")}], expected about.featured [${expected.join(", ")}]`);
}

async function checkProjects() {
  const { status, html } = await get("/projects");
  if (status !== 200) return error(`/projects returned ${status}`);

  const cards = html.split(/<li[^>]*data-project="/).slice(1).map((chunk) => {
    const name = chunk.slice(0, chunk.indexOf('"'));
    const summary = decode(chunk.match(/data-summary[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "");
    const tags = chunk.match(/data-tags="([^"]*)"/)?.[1].split(",").filter(Boolean) ?? [];
    return { name, summary, tags };
  });
  if (cards.length === 0) return error("/projects shows no projects");

  const names = cards.map((c) => c.name);
  const dupes = names.filter((n, i) => names.indexOf(n) !== i);
  if (dupes.length) error(`/projects lists some projects twice: ${[...new Set(dupes)].join(", ")}`);
  for (const h of github.hide) if (names.includes(h)) error(`/projects shows hidden repo ${h}`);
  for (const f of about.featured) if (!names.includes(f)) warn(`featured project ${f} isn't on /projects`);

  for (const c of cards) {
    if (!c.summary) error(`${c.name} has no summary on /projects`);
    else if (c.summary.length > 320) warn(`${c.name} summary is ${c.summary.length} characters (aim for ≤ 300)`);
    if (c.tags.length === 0) error(`${c.name} has no tags on /projects`);
  }
}

async function checkOther() {
  const missing = await get("/this-page-does-not-exist");
  if (missing.status !== 404) error(`unknown pages return ${missing.status}, expected 404`);

  // /dev must never be open on a deployed site: 404 (no password set) or 401 (password prompt).
  // (Skipped against a local `npm run dev`, where /dev is open on purpose.)
  if (!BASE.includes("localhost") || process.env.CI) {
    const dev = await get("/dev/github");
    if (dev.status !== 404 && dev.status !== 401) error(`/dev/github returned ${dev.status} without a password`);
  }
}

async function checkDescriptionsFile() {
  const file = path.join(process.cwd(), "src/content/ai-descriptions.json");
  let data: AiDescriptionFile;
  try {
    data = JSON.parse(await readFile(file, "utf8"));
  } catch (e) {
    return error(`ai-descriptions.json is not valid JSON: ${e instanceof Error ? e.message : e}`);
  }
  for (const [name, d] of Object.entries(data)) {
    if (typeof d.summary !== "string" || !d.summary.trim()) error(`ai-descriptions.json: ${name} has no summary`);
    else if (d.summary.length > 300) warn(`ai-descriptions.json: ${name} summary is ${d.summary.length} characters (prompt asks ≤ 300)`);
    if (!Array.isArray(d.tags)) error(`ai-descriptions.json: ${name} tags aren't a list`);
    else if (d.tags.length < 3 || d.tags.length > 6) warn(`ai-descriptions.json: ${name} has ${d.tags.length} tags (prompt asks 3–6)`);
    if (!d.treeSha) error(`ai-descriptions.json: ${name} has no treeSha`);
  }
}

async function main() {
  console.log(`checking ${BASE}`);
  await Promise.all([checkAbout(), checkProjects(), checkOther(), checkDescriptionsFile()]);
  for (const w of warnings) console.log(`⚠ ${w}`);
  for (const e of errors) console.log(`✗ ${e}`);
  if (process.env.GITHUB_ACTIONS) {
    for (const w of warnings) console.log(`::warning::${w}`);
    for (const e of errors) console.log(`::error::${e}`);
  }
  console.log(errors.length ? `${errors.length} problem(s) found` : `all checks passed${warnings.length ? ` (${warnings.length} warning(s))` : ""}`);
  if (errors.length) process.exit(1);
}

main().catch((e) => {
  console.error(`✗ couldn't run checks: ${e instanceof Error ? e.message : e}`);
  process.exit(1);
});
