/**
 * A fingerprint of a repo's files, used to tell whether its AI description is stale.
 *
 * It's the repo's file tree minus the descriptions file itself. Using the git tree
 * hash directly made personal-website look changed after every bot commit of
 * ai-descriptions.json, so it was re-described (and redeployed) every hour.
 */
export const DESCRIPTIONS_FILE = "src/content/ai-descriptions.json";

export type HashableEntry = { path: string; type: string; sha?: string };

export async function contentHash(entries: HashableEntry[]): Promise<string> {
  const lines = entries
    .filter((e) => e.type === "blob" && e.path !== DESCRIPTIONS_FILE)
    .map((e) => `${e.path}\0${e.sha ?? ""}`)
    .sort()
    .join("\n");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(lines));
  return "files:" + Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
