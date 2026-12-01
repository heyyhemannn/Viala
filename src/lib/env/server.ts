import "server-only";
import { z } from "zod";
import {
  EnvConfigurationError,
  getPublicEnv,
  type PublicEnv,
} from "./public";

function assertServerContext(): void {
  if (typeof window !== "undefined") {
    throw new EnvConfigurationError(
      "Server environment configuration cannot be accessed in browser code."
    );
  }
}

const optionalNonEmptyString = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined));

export const serverOptionalEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: optionalNonEmptyString,
  GMAIL_USER: optionalNonEmptyString,
  GMAIL_PASS: optionalNonEmptyString,
  ALLOWED_ORIGINS: optionalNonEmptyString,
});

export type ServerEnv = PublicEnv & z.infer<typeof serverOptionalEnvSchema>;

export interface GmailConfig {
  user: string;
  pass: string;
}

/**
 * Validates required public Supabase configuration on the server.
 * Fails closed when absent or using placeholder values.
 */
export function getRequiredSupabaseServerEnv(
  source: Record<string, string | undefined> = process.env
): PublicEnv {
  assertServerContext();
  return getPublicEnv({
    NODE_ENV: source.NODE_ENV,
    NEXT_PUBLIC_SUPABASE_URL: source.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      source.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: source.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}

/**
 * Returns optional server-side environment values without requiring
 * unrelated optional credentials (e.g. Gmail) for public routes or builds.
 */
export function getOptionalServerEnv(
  source: Record<string, string | undefined> = process.env
): z.infer<typeof serverOptionalEnvSchema> {
  assertServerContext();
  const parsed = serverOptionalEnvSchema.safeParse({
    SUPABASE_SERVICE_ROLE_KEY: source.SUPABASE_SERVICE_ROLE_KEY,
    GMAIL_USER: source.GMAIL_USER,
    GMAIL_PASS: source.GMAIL_PASS,
    ALLOWED_ORIGINS: source.ALLOWED_ORIGINS,
  });
  if (!parsed.success) {
    throw new EnvConfigurationError("Invalid optional server environment configuration.");
  }
  return parsed.data;
}

/**
 * Returns validated Gmail SMTP credentials if both GMAIL_USER and GMAIL_PASS
 * are configured and non-placeholder; otherwise returns null so email sending
 * disables safely.
 */
export function getOptionalGmailEnv(
  source: Record<string, string | undefined> = process.env
): GmailConfig | null {
  assertServerContext();
  const env = getOptionalServerEnv(source);
  if (!env.GMAIL_USER || !env.GMAIL_PASS) {
    return null;
  }
  const lowerUser = env.GMAIL_USER.toLowerCase();
  const lowerPass = env.GMAIL_PASS.toLowerCase();
  if (
    lowerUser.includes("example.com") ||
    lowerPass.includes("your-smtp") ||
    lowerPass.includes("placeholder")
  ) {
    return null;
  }
  return {
    user: env.GMAIL_USER,
    pass: env.GMAIL_PASS,
  };
}
