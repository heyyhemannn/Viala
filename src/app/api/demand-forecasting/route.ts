import { failClosedOperationalRoute } from "@/lib/supabase/disabled-route";

export async function GET() {
  return failClosedOperationalRoute();
}

export async function POST() {
  return failClosedOperationalRoute();
}
