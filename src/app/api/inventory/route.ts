import { failClosedOperationalRoute } from "@/lib/supabase/disabled-route";

export async function GET() {
  return failClosedOperationalRoute();
}

export async function POST() {
  return failClosedOperationalRoute();
}

export async function PUT() {
  return failClosedOperationalRoute();
}

export async function DELETE() {
  return failClosedOperationalRoute();
}
