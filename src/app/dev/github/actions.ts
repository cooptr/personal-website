"use server";

import { headers } from "next/headers";
import { updateTag } from "next/cache";
import { GITHUB_TAG } from "@/lib/github";
import { checkDevAccess } from "@/lib/devAccess";

/** Throw away the cached GitHub data so the next render re-fetches it. */
export async function forceGithubCheck() {
  // Server actions can be posted to any URL, so check access here too.
  const access = await checkDevAccess((await headers()).get("authorization"));
  if (access !== "allowed") throw new Error("Not allowed.");
  updateTag(GITHUB_TAG);
}
