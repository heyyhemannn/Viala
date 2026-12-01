'use client'

import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  createBrowserSupabaseClient,
  isBrowserSupabaseConfigured,
} from '@/lib/supabase/client'
import {
  createAuthStateController,
  sanitizeRedirectPath,
  type AuthControllerSnapshot,
  type AuthOperationResult,
  type AuthStatus,
  type AuthUser,
  type UserRole,
} from '@/lib/supabase/auth-state'

export type { AuthOperationResult, AuthStatus, AuthUser, UserRole }
export { sanitizeRedirectPath }

interface AuthContextType {
  user: AuthUser | null
  role: UserRole | null
  status: AuthStatus
  loading: boolean
  identityVerified: boolean
  authError: string | null
  isConfigured: boolean
  signIn: (email: string, password: string) => Promise<AuthOperationResult>
  signOut: () => Promise<AuthOperationResult>
  signInWithGoogle: () => Promise<AuthOperationResult>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const isConfigured = isBrowserSupabaseConfigured()
  const [snapshot, setSnapshot] = useState<AuthControllerSnapshot>(() =>
    isConfigured
      ? {
          user: null,
          status: 'loading',
          identityVerified: false,
          authError: null,
        }
      : {
          user: null,
          status: 'unconfigured',
          identityVerified: false,
          authError: 'Authentication service is not configured.',
        }
  )
  const controllerRef = useRef<ReturnType<typeof createAuthStateController> | null>(
    null
  )
  const router = useRouter()

  useEffect(() => {
    if (!isConfigured) {
      setSnapshot({
        user: null,
        status: 'unconfigured',
        identityVerified: false,
        authError: 'Authentication service is not configured.',
      })
      return
    }

    let controller: ReturnType<typeof createAuthStateController> | null = null
    let subscription: { unsubscribe: () => void } | null = null

    try {
      const supabase = createBrowserSupabaseClient()
      controller = createAuthStateController(supabase, setSnapshot)
      controllerRef.current = controller

      const listener = supabase.auth.onAuthStateChange((event, session) => {
        controller?.handleAuthStateChange(event, session)
      })
      subscription = listener.data.subscription

      void controller.restoreSession()
    } catch {
      setSnapshot({
        user: null,
        status: 'error',
        identityVerified: false,
        authError: 'Unable to initialise authentication client.',
      })
    }

    return () => {
      controller?.dispose()
      if (controllerRef.current === controller) {
        controllerRef.current = null
      }
      subscription?.unsubscribe()
    }
  }, [isConfigured])

  const signIn = async (
    email: string,
    password: string
  ): Promise<AuthOperationResult> => {
    if (!isConfigured) {
      return { error: 'Authentication service is not configured.' }
    }
    const controller = controllerRef.current
    if (!controller) {
      return { error: 'Authentication service is not ready.' }
    }
    return controller.signIn(email, password)
  }

  // Google OAuth is disabled until an approved callback flow is implemented.
  const signInWithGoogle = async (): Promise<AuthOperationResult> => {
    return { error: 'Google sign-in is not yet available.' }
  }

  const signOut = async (): Promise<AuthOperationResult> => {
    if (!isConfigured) {
      return { error: 'Authentication service is not configured.' }
    }
    const controller = controllerRef.current
    if (!controller) {
      return { error: 'Authentication service is not ready.' }
    }
    const result = await controller.signOut()
    if (!result.error && !result.superseded) {
      router.push('/login')
    }
    return result
  }

  return (
    <AuthContext.Provider
      value={{
        user: snapshot.user,
        role: null,
        status: snapshot.status,
        loading: snapshot.status === 'loading',
        identityVerified: snapshot.identityVerified,
        authError: snapshot.authError,
        isConfigured,
        signIn,
        signOut,
        signInWithGoogle,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
