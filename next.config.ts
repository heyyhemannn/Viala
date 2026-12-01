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

const isProduction = process.env.NODE_ENV === "production";
const supabaseOrigin = getConfiguredSupabaseOrigin();

const scriptSrcDirectives = [
  "'self'",
  "'unsafe-inline'",
  ...(isProduction ? [] : ["'unsafe-eval'"]),
].join(" ");

const connectSrcOrigins = [
  "'self'",
  ...(supabaseOrigin ? [supabaseOrigin] : []),
].join(" ");

const nextConfig: NextConfig = {
  reactCompiler: true,

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              `script-src ${scriptSrcDirectives}`,
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob:",
              "font-src 'self' data:",
              "media-src 'self' data: blob:",
              `connect-src ${connectSrcOrigins}`,
              "worker-src 'self' blob:",
              "frame-src 'self'",
              "frame-ancestors 'self'",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join("; "),
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
