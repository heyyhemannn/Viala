import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getPublicEnv, isPublicSupabaseConfigured } from "../env/public";

let cachedBrowserClient: SupabaseClient | null = null;

/**
 * Returns a browser-scoped Supabase client using validated public configuration.
 * Caching is strictly restricted to browser execution (`typeof window !== "undefined"`).
 * Server-side calls never read or populate the module-global browser cache.
 */
export function createBrowserSupabaseClient(): SupabaseClient {
  const env = getPublicEnv();
  if (typeof window === "undefined") {
    return createBrowserClient(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    );
  }
  if (cachedBrowserClient) {
    return cachedBrowserClient;
  }
  cachedBrowserClient = createBrowserClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
  return cachedBrowserClient;
}

export function isBrowserSupabaseConfigured(): boolean {
  return isPublicSupabaseConfigured();
}

export function resetBrowserSupabaseClientForTests(): void {
  cachedBrowserClient = null;
}
