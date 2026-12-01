/**
 * Package 1E: External AI integrations are disabled until an approved later phase.
 * Never instantiates external AI SDK clients or transmits pharmacy/user data.
 */
export async function askGemini(): Promise<string> {
  return "AI assistant is unavailable until an approved operational phase.";
}
