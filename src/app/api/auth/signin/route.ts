import { legacyAuthDisabledResponse } from "@/lib/supabase/disabled-route";

export async function POST() {
  return legacyAuthDisabledResponse();
}
