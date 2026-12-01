import { z } from "zod";

const KNOWN_PLACEHOLDER_PATTERNS = [
  "placeholder-project.supabase.co",
  "placeholder-key",
  "your-project-ref.supabase.co",
  "your-supabase-anon",
  "your-supabase-publishable",
  "changeme",
  "replace-me",
];

const ALLOWED_LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const JWT_FORMAT_REGEX = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;

function isNotPlaceholder(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return !KNOWN_PLACEHOLDER_PATTERNS.some((pattern) =>
    normalized.includes(pattern)
  );
}

function decodeBase64UrlJson(segment: string): Record<string, unknown> | null {
  try {
    const padded = segment
      .replace(/-/g, "+")
      .replace(/_/g, "/")
      .padEnd(Math.ceil(segment.length / 4) * 4, "=");
    const jsonText =
      typeof Buffer !== "undefined"
        ? Buffer.from(padded, "base64").toString("utf8")
        : atob(padded);
    const parsed: unknown = JSON.parse(jsonText);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Validates that a Supabase public key is either a publishable key (`sb_publishable_*`)
 * or a legacy JWT-style key whose decoded payload declares `role === "anon"`.
 * Rejects recognisable privileged/secret formats (`sb_secret_*`, `sbp_*`, `service_role`).
 * Note: This is a configuration safeguard only, not cryptographic verification.
 */
export function isSafePublicSupabaseKey(value: string): boolean {
  const trimmed = value.trim();
  if (!isNotPlaceholder(trimmed)) {
    return false;
  }

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("sb_secret_") ||
    lower.startsWith("sbp_") ||
    lower.includes("service_role")
  ) {
    return false;
  }

  if (trimmed.startsWith("sb_publishable_")) {
    return trimmed.length >= 24;
  }

  if (JWT_FORMAT_REGEX.test(trimmed)) {
    const parts = trimmed.split(".");
    const payload = decodeBase64UrlJson(parts[1]);
    if (!payload) {
      return false;
    }
    return payload.role === "anon";
  }

  return false;
}

export function isPrivilegedSupabaseKey(value: string): boolean {
  const trimmed = value.trim();
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith("sb_secret_") ||
    lower.startsWith("sbp_") ||
    lower.includes("service_role")
  ) {
    return true;
  }
  if (JWT_FORMAT_REGEX.test(trimmed)) {
    const payload = decodeBase64UrlJson(trimmed.split(".")[1]);
    if (payload && typeof payload.role === "string" && payload.role !== "anon") {
      return true;
    }
  }
  return false;
}

export function isValidSupabaseUrlForEnv(
  rawUrl: string,
  nodeEnv: "development" | "test" | "production"
): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }

  if (parsed.username !== "" || parsed.password !== "") {
    return false;
  }

  if (parsed.protocol === "https:") {
    return parsed.hostname.length > 0;
  }

  if (parsed.protocol === "http:" && nodeEnv !== "production") {
    return ALLOWED_LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase());
  }

  return false;
}

const publicKeyFieldSchema = z
  .string()
  .trim()
  .min(20, "Public Supabase key is required")
  .refine(
    isNotPlaceholder,
    "Public Supabase key cannot use a placeholder value"
  )
  .refine(
    isSafePublicSupabaseKey,
    "Public Supabase key must be a valid sb_publishable_* or anon JWT key (privileged keys are rejected)"
  );

export const publicEnvSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    NEXT_PUBLIC_SUPABASE_URL: z
      .string()
      .trim()
      .min(1, "NEXT_PUBLIC_SUPABASE_URL is required")
      .refine(
        isNotPlaceholder,
        "NEXT_PUBLIC_SUPABASE_URL cannot use a placeholder value"
      ),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publicKeyFieldSchema,
  })
  .superRefine((data, ctx) => {
    if (!isValidSupabaseUrlForEnv(data.NEXT_PUBLIC_SUPABASE_URL, data.NODE_ENV)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["NEXT_PUBLIC_SUPABASE_URL"],
        message:
          data.NODE_ENV === "production"
            ? "NEXT_PUBLIC_SUPABASE_URL must be a valid https:// URL without embedded credentials"
            : "NEXT_PUBLIC_SUPABASE_URL must be a valid https:// URL (or http://localhost|127.0.0.1 in non-production) without embedded credentials",
      });
    }
  });

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export class EnvConfigurationError extends Error {
  public readonly issues: string[];

  constructor(message: string, issues: string[] = []) {
    super(message);
    this.name = "EnvConfigurationError";
    this.issues = issues;
  }
}

/**
 * Pre-build safeguard: throws immediately if a recognisable privileged key
 * is assigned to NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or legacy NEXT_PUBLIC_SUPABASE_ANON_KEY,
 * even when optional vars are unset.
 */
export function assertNoPrivilegedPublicKeyConfigured(
  publishableKey: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  legacyAnonKey: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
): void {
  if (
    publishableKey &&
    publishableKey.trim().length > 0 &&
    isPrivilegedSupabaseKey(publishableKey)
  ) {
    throw new EnvConfigurationError(
      "Privileged Supabase credentials must never be configured in NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY."
    );
  }
  if (
    legacyAnonKey &&
    legacyAnonKey.trim().length > 0 &&
    isPrivilegedSupabaseKey(legacyAnonKey)
  ) {
    throw new EnvConfigurationError(
      "Privileged Supabase credentials must never be configured in NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }
}

/**
 * Pre-build safeguard: throws if both NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and
 * legacy NEXT_PUBLIC_SUPABASE_ANON_KEY are configured with conflicting values.
 */
export function assertNoConflictingPublicAliases(
  publishableKey: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  legacyAnonKey: string | undefined = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
): void {
  const pub = publishableKey?.trim();
  const anon = legacyAnonKey?.trim();
  if (pub && anon && pub !== anon) {
    throw new EnvConfigurationError(
      "Conflicting values configured for NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and legacy NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }
}

/**
 * Validates and returns browser-safe public environment variables using the canonical
 * NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY contract.
 *
 * Transitional compatibility (scheduled for removal at Phase 2):
 * - Accepts NEXT_PUBLIC_SUPABASE_ANON_KEY only when NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is unset.
 * - Rejects conflicting simultaneously configured values for both names.
 * - Uses explicit Next.js-compatible property accesses for client bundle substitution.
 */
export function getPublicEnv(
  source: Record<string, string | undefined> = {
    NODE_ENV: process.env.NODE_ENV,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  }
): PublicEnv {
  const publishableRaw = source.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  const legacyAnonRaw = source.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  assertNoPrivilegedPublicKeyConfigured(publishableRaw, legacyAnonRaw);

  if (publishableRaw && legacyAnonRaw && publishableRaw !== legacyAnonRaw) {
    throw new EnvConfigurationError(
      "Conflicting values configured for NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and legacy NEXT_PUBLIC_SUPABASE_ANON_KEY."
    );
  }

  const effectiveKey = publishableRaw || legacyAnonRaw || "";

  const parsed = publicEnvSchema.safeParse({
    NODE_ENV: source.NODE_ENV,
    NEXT_PUBLIC_SUPABASE_URL: source.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: effectiveKey,
  });

  if (!parsed.success) {
    const issues = parsed.error.issues.map(
      (issue) => `${issue.path.join(".") || "env"}: ${issue.message}`
    );
    throw new EnvConfigurationError(
      `Invalid public environment configuration: ${issues.join("; ")}`,
      issues
    );
  }
  return parsed.data;
}

export function isPublicSupabaseConfigured(
  source?: Record<string, string | undefined>
): boolean {
  try {
    getPublicEnv(source);
    return true;
  } catch {
    return false;
  }
}
