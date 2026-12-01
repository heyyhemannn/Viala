import type { NextConfig } from "next";
import { assertNoPrivilegedPublicKeyConfigured } from "./src/lib/env/public";

// Pre-build safeguard: fail immediately if a privileged Supabase key is exposed in NEXT_PUBLIC_SUPABASE_ANON_KEY,
// while allowing public marketing builds to proceed when optional Supabase env vars are absent.
assertNoPrivilegedPublicKeyConfigured();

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
              "connect-src 'self' https://generativelanguage.googleapis.com https://api.openai.com",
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
