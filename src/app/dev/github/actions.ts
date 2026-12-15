"use server";

import { updateTag } from "next/cache";
import { GITHUB_TAG } from "@/lib/github";

/** Dev-only: throw away the cached GitHub data so the next render re-fetches it. */
export async function forceGithubCheck() {
  if (process.env.NODE_ENV !== "development") throw new Error("Only available in development.");
  updateTag(GITHUB_TAG);
}
