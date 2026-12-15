import { NextResponse, type NextRequest } from "next/server";
import { DEV_REALM, checkDevAccess } from "@/lib/devAccess";

/** Guards /dev/*: browser password prompt when DEV_TOOLS_PASSWORD is set, 404 when dev tools are off. */
export async function proxy(request: NextRequest) {
  const access = await checkDevAccess(request.headers.get("authorization"));

  if (access === "disabled") {
    return new NextResponse("Not found", { status: 404 });
  }
  if (access === "needs-login") {
    return new NextResponse("Authentication required", {
      status: 401,
      headers: { "WWW-Authenticate": `Basic realm="${DEV_REALM}", charset="UTF-8"` },
    });
  }
  const res = NextResponse.next();
  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export const config = {
  matcher: ["/dev", "/dev/:path*"],
};
