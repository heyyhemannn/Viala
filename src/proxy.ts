import { NextResponse, type NextRequest } from "next/server";
import {
  applyCookiesToResponse,
  updateSupabaseSession,
} from "@/lib/supabase/proxy";

const PROTECTED_PREFIXES = ["/dashboard", "/admin"];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js)$).*)",
  ],
};

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (process.env.NODE_ENV === "production" && (pathname === "/test" || pathname.startsWith("/test/"))) {
    return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const { response, userClaims, isConfigured } =
    await updateSupabaseSession(request);

  if (isProtectedPath(request.nextUrl.pathname)) {
    if (!response.headers.get("Cache-Control")) {
      response.headers.set(
        "Cache-Control",
        "private, no-cache, no-store, must-revalidate, max-age=0"
      );
    }
    if (!isConfigured || !userClaims) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirectedFrom", request.nextUrl.pathname);
      const redirectResponse = NextResponse.redirect(loginUrl);
      redirectResponse.headers.set(
        "Cache-Control",
        "private, no-cache, no-store, must-revalidate, max-age=0"
      );
      return applyCookiesToResponse(response, redirectResponse);
    }
  }

  return response;
}
