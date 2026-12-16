import saved from "@/content/ai-descriptions.json";
import type { AiDescription } from "./describe";

/*
 * Gemini-written descriptions for the projects page, committed to the repo by
 * the hourly "describe projects" GitHub Action (scripts/describe-projects.ts).
 * You can edit src/content/ai-descriptions.json by hand, but an entry is
 * rewritten the next time that repo's files change. For a permanent fix use
 * github.overrides in src/content/site.ts.
 */

/** `treeSha` holds contentHash() of the repo's files (see contentHash.ts), despite the older name. */
export type SavedDescription = AiDescription & { treeSha: string; promptVersion: number };
export type AiDescriptionFile = Record<string, SavedDescription>;

export type AiResult =
  | { status: "current" | "outdated"; value: SavedDescription }
  | { status: "none" };

/** `treeSha` is the repo's current contentHash(), if known. */
export function getAiDescription(name: string, treeSha?: string): AiResult {
  const value = (saved as AiDescriptionFile)[name];
  if (!value) return { status: "none" };
  return { status: treeSha && treeSha !== value.treeSha ? "outdated" : "current", value };
}
