import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { getPublicEnv, isPublicSupabaseConfigured } from "../env/public";

export interface ProxySessionResult {
  response: NextResponse;
  userClaims: Record<string, unknown> | null;
  isConfigured: boolean;
}

const ALLOWED_CACHE_HEADERS: Record<string, string> = {
  "cache-control": "Cache-Control",
  expires: "Expires",
  pragma: "Pragma",
};

const DEFAULT_NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
  Expires: "0",
  Pragma: "no-cache",
};

const REQUIRED_CACHE_DIRECTIVES = [
  "private",
  "no-cache",
  "no-store",
  "must-revalidate",
  "max-age=0",
];

function hasStrictNoStoreDirectives(value: string): boolean {
  const directives = new Set(
    value
      .split(",")
      .map((part) => part.trim().toLowerCase())
      .filter((part) => part.length > 0)
  );
  return REQUIRED_CACHE_DIRECTIVES.every((d) => directives.has(d));
}

function applyAllowedCacheHeaders(
  target: Headers,
  incoming: Record<string, string>
): void {
  for (const [rawKey, rawValue] of Object.entries(incoming)) {
    const canonical = ALLOWED_CACHE_HEADERS[rawKey.toLowerCase()];
    if (canonical && typeof rawValue === "string" && rawValue.trim().length > 0) {
      if (
        canonical === "Cache-Control" &&
        !hasStrictNoStoreDirectives(rawValue)
      ) {
        target.set(canonical, DEFAULT_NO_STORE_HEADERS["Cache-Control"]);
      } else {
        target.set(canonical, rawValue);
      }
    }
  }
}

export function applyCookiesToResponse(
  source: NextResponse,
  target: NextResponse
): NextResponse {
  source.cookies.getAll().forEach((cookie) => {
    target.cookies.set(cookie);
  });
  for (const canonical of Object.values(ALLOWED_CACHE_HEADERS)) {
    const val = source.headers.get(canonical);
    if (val) {
      target.headers.set(canonical, val);
    }
  }
  return target;
}

/**
 * Refreshes the Supabase session in Next.js 16 Proxy using verified claims (`auth.getClaims()`),
 * accumulating all cookie batches and SDK-provided cache-protection headers (`Cache-Control`,
 * `Expires`, `Pragma`) across `setAll(cookiesToSet, headers)` callbacks.
 */
export async function updateSupabaseSession(
  request: NextRequest
): Promise<ProxySessionResult> {
  let supabaseResponse = NextResponse.next({
    request,
  });

  if (!isPublicSupabaseConfigured()) {
    return {
      response: supabaseResponse,
      userClaims: null,
      isConfigured: false,
    };
  }

  const env = getPublicEnv();
  const accumulatedCookies = new Map<
    string,
    { name: string; value: string; options?: CookieOptions }
  >();
  const accumulatedHeaders: Record<string, string> = {};

  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers = {}) {
          cookiesToSet.forEach(({ name, value, options }) => {
            accumulatedCookies.set(name, { name, value, options });
            request.cookies.set(name, value);
          });

          for (const [rawKey, rawValue] of Object.entries(headers)) {
            const canonical = ALLOWED_CACHE_HEADERS[rawKey.toLowerCase()];
            if (canonical && typeof rawValue === "string" && rawValue.trim().length > 0) {
              accumulatedHeaders[canonical] = rawValue;
            }
          }

          supabaseResponse = NextResponse.next({
            request,
          });

          accumulatedCookies.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
          applyAllowedCacheHeaders(supabaseResponse.headers, accumulatedHeaders);
        },
      },
    }
  );

  try {
    const { data, error } = await supabase.auth.getClaims();
    if (accumulatedCookies.size > 0 || data?.claims) {
      if (!accumulatedHeaders["Cache-Control"]) {
        applyAllowedCacheHeaders(
          supabaseResponse.headers,
          DEFAULT_NO_STORE_HEADERS
        );
      } else {
        applyAllowedCacheHeaders(supabaseResponse.headers, accumulatedHeaders);
      }
    }
    if (error || !data?.claims) {
      return {
        response: supabaseResponse,
        userClaims: null,
        isConfigured: true,
      };
    }
    return {
      response: supabaseResponse,
      userClaims: data.claims as Record<string, unknown>,
      isConfigured: true,
    };
  } catch {
    applyAllowedCacheHeaders(supabaseResponse.headers, DEFAULT_NO_STORE_HEADERS);
    return {
      response: supabaseResponse,
      userClaims: null,
      isConfigured: true,
    };
  }
}
