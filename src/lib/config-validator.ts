/**
 * Configuration Validator
 * Delegates environment validation to the canonical Zod env boundary without exposing secret values.
 */

import {
  assertNoPrivilegedPublicKeyConfigured,
  getPublicEnv,
} from "./env/public";

const PLACEHOLDER_MARKERS = ["example.com", "your-smtp", "placeholder"];

function isConfiguredNonPlaceholder(value: string | undefined): boolean {
  const trimmed = value?.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  return !PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker));
}

export interface ConfigValidation {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  mode: "production" | "demo" | "development";
}

export class ConfigValidator {
  static validateEnvironment(): ConfigValidation {
    const errors: string[] = [];
    const warnings: string[] = [];

    let hasPrivilegedKeyError = false;
    try {
      assertNoPrivilegedPublicKeyConfigured();
    } catch (err) {
      hasPrivilegedKeyError = true;
      errors.push(
        err instanceof Error
          ? err.message
          : "Privileged Supabase key must not be configured as NEXT_PUBLIC_SUPABASE_ANON_KEY"
      );
    }

    if (!hasPrivilegedKeyError) {
      try {
        getPublicEnv();
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Supabase public configuration is missing or invalid";
        if (process.env.NODE_ENV === "production") {
          errors.push(msg);
        } else {
          warnings.push(msg);
        }
      }
    }

    if (typeof window === "undefined") {
      const hasGmailUser = isConfiguredNonPlaceholder(process.env.GMAIL_USER);
      const hasGmailPass = isConfiguredNonPlaceholder(process.env.GMAIL_PASS);
      if (!hasGmailUser || !hasGmailPass) {
        warnings.push(
          "Optional Gmail SMTP configuration is absent - demo email notifications are disabled"
        );
      }
    }

    const mode: "production" | "demo" | "development" =
      process.env.NODE_ENV === "production" ? "production" : "development";

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      mode,
    };
  }

  static logConfigurationStatus(): ConfigValidation {
    const validation = this.validateEnvironment();

    console.log(
      `[config] Configuration Status: ${validation.mode.toUpperCase()} MODE`
    );

    if (validation.errors.length > 0) {
      console.error("[config] Configuration Errors:");
      validation.errors.forEach((error) => console.error(`  - ${error}`));
    }

    if (validation.warnings.length > 0) {
      console.warn("[config] Configuration Warnings:");
      validation.warnings.forEach((warning) => console.warn(`  - ${warning}`));
    }

    return validation;
  }
}