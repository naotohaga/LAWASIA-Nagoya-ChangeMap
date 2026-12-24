import { NextRequest, NextResponse } from "next/server";

// The public preview serves only the pages and read APIs needed by visitors.
export function proxy(request: NextRequest) {
  if (process.env.PUBLIC_VIEW_ONLY !== "1") return NextResponse.next();

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new NextResponse("閲覧専用です", { status: 403 });
  }
  const path = request.nextUrl.pathname;
  const publicPage = path === "/" || path === "/roadmap" ||
    (path !== "/projects/new" && /^\/projects\/prj_[^/]+\/?$/.test(path));
  const publicApi = path === "/api/auth/me" || path === "/api/projects" ||
    /^\/api\/projects\/prj_[^/]+\/?$/.test(path);
  const asset = path === "/favicon.ico" || path.startsWith("/_next/static/");

  if (!publicPage && !publicApi && !asset) {
    return new NextResponse("閲覧専用です", { status: 403 });
  }
  return NextResponse.next();
}
