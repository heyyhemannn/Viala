"use client";

import {
  isBrowserSupabaseConfigured,
} from "@/lib/supabase/client";

export function TestConnectionClient() {
  const configured = isBrowserSupabaseConfigured();

  return (
    <div className="min-h-screen bg-[#F8F7F5] flex items-center justify-center p-10">
      <div className="bg-white rounded-2xl border border-[#E4E0D9] shadow-sm p-10 max-w-md w-full text-center space-y-4">
        <h1 className="text-lg font-black text-[#0D2B1A]">
          Development authentication configuration
        </h1>
        <p className="text-sm text-[#5C7A68]">
          {configured ? "Public Supabase configuration is valid." : "Public Supabase configuration is missing or invalid."}
        </p>
      </div>
    </div>
  );
}
