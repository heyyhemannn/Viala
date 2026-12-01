import type { NextConfig } from "next";
import {
  assertNoConflictingPublicAliases,
  assertNoPrivilegedPublicKeyConfigured,
  isValidSupabaseUrlForEnv,
} from "./src/lib/env/public";

// Pre-build safeguard: fail immediately if a privileged Supabase key is exposed in
// NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or legacy NEXT_PUBLIC_SUPABASE_ANON_KEY,
// or if conflicting aliases are configured, while allowing public marketing builds
// to proceed when optional Supabase env vars are absent.
assertNoPrivilegedPublicKeyConfigured();
assertNoConflictingPublicAliases();

function getConfiguredSupabaseOrigin(): string | null {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const nodeEnv =
    process.env.NODE_ENV === "production" || process.env.NODE_ENV === "test"
      ? process.env.NODE_ENV
      : "development";
  if (!rawUrl || !isValidSupabaseUrlForEnv(rawUrl, nodeEnv)) {
    return null;
  }
  return new URL(rawUrl).origin;
}

const supabaseOrigin = getConfiguredSupabaseOrigin();
const connectSrcOrigins = [
  "'self'",
  ...(supabaseOrigin ? [supabaseOrigin] : []),
  "https://generativelanguage.googleapis.com",
  "https://api.openai.com",
].join(" ");

const nextConfig: NextConfig = {
  reactCompiler: true,

  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://apis.google.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' data: blob: https://lh3.googleusercontent.com",
              "font-src 'self' data: https://fonts.gstatic.com",
              "media-src 'self' data: blob:",
              `connect-src ${connectSrcOrigins}`,
              "worker-src 'self' blob:",
              "frame-src 'self'",
            ].join('; ')
          },
          {
            key: 'X-Frame-Options',
            value: 'SAMEORIGIN'
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff'
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin'
          }
        ]
      }
    ]
  }
};

export default nextConfig;
