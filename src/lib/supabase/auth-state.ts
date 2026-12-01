import type {
  AuthChangeEvent,
  Session,
  SupabaseClient,
  User,
} from "@supabase/supabase-js";

export type UserRole = "admin" | "manager" | "analyst" | "viewer" | "pharmacist";

export type AuthStatus =
  | "loading"
  | "unauthenticated"
  | "authenticated"
  | "unconfigured"
  | "error";

export interface AuthUser {
  id: string;
  email: string;
  /** Permissions and roles are deferred to Phase 2 DB-backed authorisation. */
  role: UserRole | null;
  full_name?: string;
  pharmacy_id?: undefined;
  organization_id?: undefined;
}

export interface AuthControllerSnapshot {
  user: AuthUser | null;
  status: AuthStatus;
  identityVerified: boolean;
  authError: string | null;
}

export interface AuthOperationResult {
  error?: string;
  superseded?: boolean;
}

const TRUSTED_ORIGIN = "https://app.local";

/**
 * Approved, currently existing internal post-login destinations.
 * Excludes `/login` (prevents loops), prototype `/test`, and unimplemented `/dashboard` / `/admin`.
 */
export const APPROVED_INTERNAL_ROUTES = new Set<string>([
  "/",
  "/book-demo",
  "/outcomes",
  "/platform",
  "/pricing",
  "/contact",
]);

const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/;

/**
 * Validates candidate redirect paths against a fixed trusted origin and an approved
 * internal route allowlist. Rejects external URLs, protocol-relative URLs, backslashes,
 * control characters, login loops, prototype `/test`, and unavailable routes.
 */
export function sanitizeRedirectPath(
  rawPath: string | null | undefined,
  fallback = "/"
): string {
  if (typeof rawPath !== "string") return fallback;
  const trimmed = rawPath.trim();
  if (
    trimmed.length === 0 ||
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    CONTROL_CHARS_REGEX.test(trimmed)
  ) {
    return fallback;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed, TRUSTED_ORIGIN);
  } catch {
    return fallback;
  }

  if (parsed.origin !== TRUSTED_ORIGIN) {
    return fallback;
  }

  if (!APPROVED_INTERNAL_ROUTES.has(parsed.pathname)) {
    return fallback;
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export function mapSupabaseAuthError(
  action: "signin" | "signout" | "restore",
  error: unknown
): string {
  if (action === "signin") {
    const raw =
      error && typeof error === "object" && "message" in error
        ? String((error as { message: unknown }).message).toLowerCase()
        : "";
    if (raw.includes("invalid login credentials")) {
      return "Invalid email or password.";
    }
    if (raw.includes("email not confirmed")) {
      return "Please confirm your email address before signing in.";
    }
    return "Unable to sign in. Please try again.";
  }

  if (action === "signout") {
    return "Unable to sign out cleanly. Please try again.";
  }

  return "Unable to verify authentication session.";
}

function isMissingOrExpiredSessionError(error: unknown): boolean {
  if (!error || typeof error !== "object" || !("message" in error)) {
    return false;
  }
  const msg = String((error as { message: unknown }).message).toLowerCase();
  return (
    msg.includes("auth session missing") ||
    msg.includes("invalid jwt") ||
    msg.includes("jwt expired") ||
    msg.includes("session_not_found")
  );
}

/**
 * Maps a Supabase Auth user to an identity-only AuthUser.
 * Never derives operational roles, organisation IDs, or pharmacy IDs from user_metadata.
 */
export function mapSupabaseUser(supabaseUser: User): AuthUser {
  const rawFullName = supabaseUser.user_metadata?.full_name;
  return {
    id: supabaseUser.id,
    email: supabaseUser.email ?? "",
    role: null,
    full_name: typeof rawFullName === "string" ? rawFullName : undefined,
    organization_id: undefined,
    pharmacy_id: undefined,
  };
}

/**
 * Deterministic authentication state controller:
 * - Serialises session-mutating commands (`signIn`, `signOut`) through a single promise queue
 *   so at most one SDK mutation executes at a time and stale queued commands never mutate the SDK.
 * - Tracks active `getUser()` verifications via `activeVerifyCount` independently from
 *   result eligibility (`verifySeq`), preventing permanently stale lifecycle flags.
 * - Buffers SDK auth events received during an active command and reconciles them once
 *   the command settles.
 */
export function createAuthStateController(
  supabase: SupabaseClient,
  onSnapshot: (snapshot: AuthControllerSnapshot) => void
) {
  let latestCommandId = 0;
  let verifySeq = 0;
  let activeCommandCount = 0;
  let activeVerifyCount = 0;
  let verifyScheduled = false;
  let disposed = false;
  let commandTail: Promise<void> = Promise.resolve();
  let pendingEvent: { event: AuthChangeEvent; session: Session | null } | null =
    null;

  let current: AuthControllerSnapshot = {
    user: null,
    status: "loading",
    identityVerified: false,
    authError: null,
  };

  function emit(next: AuthControllerSnapshot): void {
    if (disposed) return;
    current = next;
    onSnapshot(next);
  }

  async function verifyIdentity(options?: {
    preserveError?: string | null;
    allowDuringCommand?: boolean;
    expectedCommandId?: number;
  }): Promise<void> {
    if (disposed) return;
    const preserveError = options?.preserveError ?? null;
    const allowDuringCommand = options?.allowDuringCommand ?? false;
    const expectedCommandId = options?.expectedCommandId;
    const myVerify = ++verifySeq;
    const cmdAtStart = latestCommandId;
    activeVerifyCount += 1;

    try {
      const { data, error } = await supabase.auth.getUser();
      const commandChanged =
        expectedCommandId !== undefined
          ? expectedCommandId !== latestCommandId
          : cmdAtStart !== latestCommandId;
      if (
        disposed ||
        myVerify !== verifySeq ||
        commandChanged ||
        (!allowDuringCommand && activeCommandCount > 0)
      ) {
        return;
      }

      if (error) {
        if (isMissingOrExpiredSessionError(error)) {
          emit({
            user: null,
            status: "unauthenticated",
            identityVerified: false,
            authError: preserveError,
          });
        } else {
          emit({
            user: null,
            status: "error",
            identityVerified: false,
            authError: preserveError ?? mapSupabaseAuthError("restore", error),
          });
        }
        return;
      }

      if (data.user) {
        emit({
          user: mapSupabaseUser(data.user),
          status: "authenticated",
          identityVerified: true,
          authError: preserveError,
        });
      } else {
        emit({
          user: null,
          status: "unauthenticated",
          identityVerified: false,
          authError: preserveError,
        });
      }
    } catch (err) {
      const commandChanged =
        expectedCommandId !== undefined
          ? expectedCommandId !== latestCommandId
          : cmdAtStart !== latestCommandId;
      if (
        disposed ||
        myVerify !== verifySeq ||
        commandChanged ||
        (!allowDuringCommand && activeCommandCount > 0)
      ) {
        return;
      }
      emit({
        user: null,
        status: "error",
        identityVerified: false,
        authError: preserveError ?? mapSupabaseAuthError("restore", err),
      });
    } finally {
      activeVerifyCount = Math.max(0, activeVerifyCount - 1);
    }
  }

  function scheduleVerify(): void {
    if (disposed || verifyScheduled) return;
    verifyScheduled = true;
    Promise.resolve().then(() => {
      verifyScheduled = false;
      if (!disposed && activeCommandCount === 0) {
        void verifyIdentity();
      }
    });
  }

  function applyAuthEvent(
    event: AuthChangeEvent,
    session: Session | null
  ): void {
    if (disposed) return;

    if (event === "SIGNED_OUT" || !session?.user) {
      if (event === "INITIAL_SESSION" && activeVerifyCount > 0) {
        return;
      }
      verifySeq += 1;
      emit({
        user: null,
        status: "unauthenticated",
        identityVerified: false,
        authError: null,
      });
      return;
    }

    if (event === "INITIAL_SESSION") {
      if (current.identityVerified && current.user?.id === session.user.id) {
        return;
      }
      emit({
        user: mapSupabaseUser(session.user),
        status: "authenticated",
        identityVerified: false,
        authError: null,
      });
      scheduleVerify();
      return;
    }

    // SIGNED_IN, TOKEN_REFRESHED, USER_UPDATED
    emit({
      user: mapSupabaseUser(session.user),
      status: "authenticated",
      identityVerified: false,
      authError: null,
    });
    scheduleVerify();
  }

  function flushPendingEventIfIdle(): void {
    if (disposed || activeCommandCount > 0 || !pendingEvent) {
      return;
    }
    const buffered = pendingEvent;
    pendingEvent = null;

    // Ignore redundant SIGNED_IN for the exact user already verified by the command itself.
    if (
      buffered.event === "SIGNED_IN" &&
      current.status === "authenticated" &&
      current.identityVerified &&
      buffered.session?.user?.id === current.user?.id
    ) {
      return;
    }

    // Ignore redundant SIGNED_OUT when the command already settled unauthenticated.
    if (
      buffered.event === "SIGNED_OUT" &&
      current.status === "unauthenticated"
    ) {
      return;
    }

    applyAuthEvent(buffered.event, buffered.session);
  }

  function enqueueCommand<T extends AuthOperationResult>(
    executor: (myCmd: number) => Promise<T>
  ): Promise<T> {
    if (disposed) {
      return Promise.resolve({ superseded: true } as T);
    }
    const myCmd = ++latestCommandId;
    verifySeq += 1;

    const run = commandTail.then(async (): Promise<T> => {
      if (disposed || myCmd !== latestCommandId) {
        return { superseded: true } as T;
      }
      activeCommandCount += 1;
      try {
        return await executor(myCmd);
      } finally {
        activeCommandCount = Math.max(0, activeCommandCount - 1);
        if (myCmd === latestCommandId) {
          Promise.resolve().then(() => flushPendingEventIfIdle());
        }
      }
    });

    commandTail = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  return {
    getSnapshot(): AuthControllerSnapshot {
      return current;
    },

    dispose(): void {
      disposed = true;
      latestCommandId += 1;
      verifySeq += 1;
      pendingEvent = null;
    },

    async restoreSession(): Promise<void> {
      await verifyIdentity();
    },

    handleAuthStateChange(
      event: AuthChangeEvent,
      session: Session | null
    ): void {
      if (disposed) return;

      if (activeCommandCount > 0) {
        // Buffer the latest SDK event received during an active command for post-command reconciliation.
        pendingEvent = { event, session };
        return;
      }

      applyAuthEvent(event, session);
    },

    signIn(email: string, password: string): Promise<AuthOperationResult> {
      return enqueueCommand(async (myCmd) => {
        try {
          const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password,
          });

          if (disposed) {
            return { superseded: true };
          }

          if (error || !data.user) {
            const message = mapSupabaseAuthError("signin", error);
            if (myCmd === latestCommandId) {
              await verifyIdentity({
                preserveError: message,
                allowDuringCommand: true,
                expectedCommandId: myCmd,
              });
            }
            return myCmd !== latestCommandId
              ? { superseded: true }
              : { error: message };
          }

          emit({
            user: mapSupabaseUser(data.user),
            status: "authenticated",
            identityVerified: true,
            authError: null,
          });

          return myCmd !== latestCommandId ? { superseded: true } : {};
        } catch (err) {
          if (disposed || myCmd !== latestCommandId) {
            return { superseded: true };
          }
          const message = mapSupabaseAuthError("signin", err);
          await verifyIdentity({
            preserveError: message,
            allowDuringCommand: true,
            expectedCommandId: myCmd,
          });
          return myCmd !== latestCommandId
            ? { superseded: true }
            : { error: message };
        }
      });
    },

    signOut(): Promise<AuthOperationResult> {
      return enqueueCommand(async (myCmd) => {
        try {
          const { error } = await supabase.auth.signOut();

          if (disposed) {
            return { superseded: true };
          }

          if (error) {
            const message = mapSupabaseAuthError("signout", error);
            if (myCmd === latestCommandId) {
              await verifyIdentity({
                preserveError: message,
                allowDuringCommand: true,
                expectedCommandId: myCmd,
              });
            }
            return myCmd !== latestCommandId
              ? { superseded: true }
              : { error: message };
          }

          emit({
            user: null,
            status: "unauthenticated",
            identityVerified: false,
            authError: null,
          });

          return myCmd !== latestCommandId ? { superseded: true } : {};
        } catch (err) {
          if (disposed || myCmd !== latestCommandId) {
            return { superseded: true };
          }
          const message = mapSupabaseAuthError("signout", err);
          await verifyIdentity({
            preserveError: message,
            allowDuringCommand: true,
            expectedCommandId: myCmd,
          });
          return myCmd !== latestCommandId
            ? { superseded: true }
            : { error: message };
        }
      });
    },
  };
}
