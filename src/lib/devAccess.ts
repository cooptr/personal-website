/*
 * Who can use the /dev tools.
 *
 *   DEV_TOOLS_PASSWORD set   → anyone with the username + password, in any environment
 *   not set, `next dev`      → open (your own machine)
 *   not set, production      → nobody (/dev is a 404)
 *
 * Checked in three places: src/proxy.ts (before /dev pages load), the /dev page
 * itself, and every /dev server action (actions can be called from any URL, so
 * the proxy alone can't protect them).
 */

export const DEV_REALM = "dev tools";

const password = () => process.env.DEV_TOOLS_PASSWORD ?? "";
const username = () => process.env.DEV_TOOLS_USER || "cooptr";

export function devToolsEnabled(): boolean {
  return password() !== "" || process.env.NODE_ENV === "development";
}

/** Compares two strings in constant time by hashing both first. */
async function safeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const x = new Uint8Array(ha);
  const y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export type DevAccess = "allowed" | "needs-login" | "disabled";

/** `authorization` is the request's Authorization header (HTTP Basic). */
export async function checkDevAccess(authorization: string | null): Promise<DevAccess> {
  if (!devToolsEnabled()) return "disabled";
  if (password() === "") return "allowed"; // development with no password set

  const match = authorization?.match(/^Basic\s+(.+)$/i);
  if (!match) return "needs-login";
  let decoded = "";
  try {
    decoded = atob(match[1]);
  } catch {
    return "needs-login";
  }
  const sep = decoded.indexOf(":");
  if (sep < 0) return "needs-login";
  const [userOk, passOk] = await Promise.all([
    safeEqual(decoded.slice(0, sep), username()),
    safeEqual(decoded.slice(sep + 1), password()),
  ]);
  return userOk && passOk ? "allowed" : "needs-login";
}
