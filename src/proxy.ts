import { NextResponse, type NextRequest } from "next/server";
import { getRepositories } from "@/db/get-repositories";
import { routeBusinessPage } from "@/lib/routing/business-page-route";

// Matches no route, so Next renders app/not-found.tsx with a 404. Vercel serves "/_not-found" itself as a
// static page with a 200, and a folder starting with "_" can never become a route that would answer this.
const UNROUTED_PATH = "/_missing-business";

// With Cache Components the page shell is sent with a 200 before the page can look the business up, so
// the status for a missing or moved page is decided here, before rendering starts.
export async function proxy(request: NextRequest) {
  // Server Actions post to the same path; the page and the action handle a vanished business themselves.
  if (request.method !== "GET" && request.method !== "HEAD") return NextResponse.next();

  const slug = request.nextUrl.pathname.split("/")[2] ?? "";
  const route = await routeBusinessPage(getRepositories().catalog, slug);
  switch (route.kind) {
    case "page":
      return NextResponse.next();
    case "moved":
      return NextResponse.redirect(new URL(`/b/${route.slug}${request.nextUrl.search}`, request.url), 308);
    case "missing":
      return NextResponse.rewrite(new URL(UNROUTED_PATH, request.url));
  }
}

export const config = { matcher: "/b/:slug" };
