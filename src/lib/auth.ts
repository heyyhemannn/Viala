/**
 * Legacy Server-side Authentication Utilities (FAIL-CLOSED)
 * Hardcoded demo credentials and fallback JWT signing secrets have been removed.
 * Pending full removal in Phase 1 Package 1D (@supabase/ssr adoption).
 */

import { NextRequest } from 'next/server'
import type { AuthUser, JWTPayload, UserRole } from './auth-types'

export type { AuthUser, JWTPayload, UserRole }

const LEGACY_AUTH_DISABLED_MESSAGE =
  'Legacy JWT authentication is disabled pending Supabase Auth migration.'

export class AuthService {
  static async signUp(_userData: {
    email: string
    password: string
    name?: string
    role?: string
    pharmacy_id?: string
    [key: string]: unknown
  }): Promise<{
    success: boolean
    user?: AuthUser & { name?: string }
    error?: string
  }> {
    return {
      success: false,
      error: LEGACY_AUTH_DISABLED_MESSAGE,
    }
  }

  static async signIn(_email: string, _password: string): Promise<{
    success: boolean
    user?: AuthUser
    token?: string
    error?: string
  }> {
    return {
      success: false,
      error: LEGACY_AUTH_DISABLED_MESSAGE,
    }
  }

  static async verifyToken(_token: string): Promise<{
    valid: boolean
    user?: AuthUser
    error?: string
  }> {
    return {
      valid: false,
      error: LEGACY_AUTH_DISABLED_MESSAGE,
    }
  }

  static async getUserFromRequest(_request: NextRequest): Promise<AuthUser | null> {
    return null
  }

  static hasRole(_user: AuthUser, _requiredRoles: UserRole[]): boolean {
    return false
  }

  static canAccessPharmacy(_user: AuthUser, _pharmacyId: string): boolean {
    return false
  }

  static generateJWT(_payload: Omit<JWTPayload, 'iat' | 'exp'>): string {
    throw new Error(LEGACY_AUTH_DISABLED_MESSAGE)
  }
}

/** Client-side stub — real implementation is in auth-provider.tsx */
export function useAuth() {
  return {
    user: null,
    loading: true,
    signIn: async (_email: string, _password: string) => {},
    signOut: async () => {},
    hasRole: (_roles: UserRole[]) => false,
  }
}