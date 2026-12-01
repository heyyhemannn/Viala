import "server-only";
import { NextResponse } from "next/server";
import { getVerifiedServerUser } from "./server";

/**
 * Fail-closed handler for operational routes during Package 1D before Phase 2
 * DB-backed organisation/branch authorisation is implemented.
 */
export async function failClosedOperationalRoute(): Promise<NextResponse> {
  const headers = { "Cache-Control": "private, no-store, max-age=0" };
  try {
    const user = await getVerifiedServerUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Authentication required." },
        { status: 401, headers }
      );
    }
    return NextResponse.json(
      {
        success: false,
        error:
          "Operational access is unavailable until Phase 2 authorisation is implemented.",
      },
      { status: 503, headers }
    );
  } catch {
    return NextResponse.json(
      { success: false, error: "Authentication required." },
      { status: 401, headers }
    );
  }
}

export function legacyAuthDisabledResponse(): NextResponse {
  return NextResponse.json(
    {
      success: false,
      error: "Legacy authentication endpoint is disabled. Use Supabase Auth.",
    },
    { status: 410, headers: { "Cache-Control": "no-store" } }
  );
}
