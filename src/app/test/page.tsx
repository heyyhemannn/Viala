import { notFound } from "next/navigation";
import { TestConnectionClient } from "./test-connection-client";

export const dynamic = "force-dynamic";

/**
 * Package 1E: Development-only public configuration check.
 * Explicitly returns 404 (notFound) in production via server-side enforcement.
 */
export default function TestPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }
  return <TestConnectionClient />;
}
