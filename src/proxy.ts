import { NextResponse, type NextRequest } from "next/server";

/** Next answers a broken escape in an address, such as "%E0%A4%A", with a server error. It is only a page that does not exist. */
export function proxy(req: NextRequest) {
  try { decodeURIComponent(req.nextUrl.pathname); } catch { return NextResponse.rewrite(new URL("/not-found", req.url), { status: 404 }); }
}
export const config = { matcher: ["/p/:path*", "/r/:path*", "/campus/:path*", "/guide/:path*", "/api/:path*"] };
