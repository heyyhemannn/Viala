import { legacyAuthDisabledResponse } from "@/lib/supabase/disabled-route";

export async function GET() {
  return legacyAuthDisabledResponse();
}
