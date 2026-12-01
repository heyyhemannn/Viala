import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getRequiredSupabaseServerEnv } from "../env/server";

const ALLOWED_CACHE_HEADERS: Record<string, string> = {
  "cache-control": "Cache-Control",
  expires: "Expires",
  pragma: "Pragma",
};

export interface ServerClientOptions {
  /**
   * Set to `true` in Route Handlers and Server Actions where cookie writes
   * must succeed (e.g. sign-in, sign-out, callback exchange).
   * Leave `false` (default) in Server Components where Next.js forbids cookie mutation.
   */
  allowCookieWrite?: boolean;
  /**
   * Optional Headers target for writable Route Handlers / Server Actions so
   * SDK-provided cache-protection headers (`Cache-Control`, `Expires`, `Pragma`)
   * from `setAll(cookiesToSet, headers)` can be propagated to the outgoing response.
   * Callers MUST attach these headers to the actual outgoing `NextResponse`.
   */
  responseHeaders?: Headers;
}

/**
 * Creates a request-scoped Supabase server client using validated public configuration
 * and Next.js asynchronous `cookies()`. Never caches a server-global client.
 */
export async function createServerSupabaseClient(
  options: ServerClientOptions = {}
): Promise<SupabaseClient> {
  const { allowCookieWrite = false, responseHeaders } = options;
  const env = getRequiredSupabaseServerEnv();
  const cookieStore = await cookies();

  return createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet, headers = {}) {
          if (allowCookieWrite && responseHeaders) {
            for (const [rawKey, rawValue] of Object.entries(headers)) {
              const canonical = ALLOWED_CACHE_HEADERS[rawKey.toLowerCase()];
              if (canonical && typeof rawValue === "string" && rawValue.trim().length > 0) {
                responseHeaders.set(canonical, rawValue);
              }
            }
          }

          if (!allowCookieWrite) {
            try {
              cookiesToSet.forEach(({ name, value, options: cookieOptions }) => {
                cookieStore.set(name, value, cookieOptions);
              });
            } catch (err) {
              const isReadOnlyServerComponentError =
                err instanceof Error &&
                err.message.includes(
                  "Cookies can only be modified in a Server Action or Route Handler"
                );
              if (!isReadOnlyServerComponentError) {
                throw err;
              }
            }
            return;
          }

          cookiesToSet.forEach(({ name, value, options: cookieOptions }) => {
            cookieStore.set(name, value, cookieOptions);
          });
        },
      },
    }
  );
}

/**
 * Performs an authoritative Auth-server identity check (`auth.getUser()`).
 * Does not trust `auth.getSession()` alone.
 */
export async function getVerifiedServerUser(): Promise<User | null> {
  const supabase = await createServerSupabaseClient({ allowCookieWrite: false });
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) {
    return null;
  }
  return user;
}
