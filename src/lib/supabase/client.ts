import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;

/**
 * Optional Supabase client initialized ONLY when public env vars are provided.
 * Strictly reserved for anonymous telemetry / rate-limit stubs.
 * Zero auth gating, zero file storage, zero database persistence of user files.
 */
export function getOptionalSupabaseClient(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return null;
  }

  if (!cachedClient) {
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }

  return cachedClient;
}

export interface AnonymousTelemetryPayload {
  tool:
    | "image-convert"
    | "images-to-pdf"
    | "pdf-merge"
    | "pdf-split"
    | "pdf-rotate"
    | "text-json";
  outputFormat: string;
}

/**
 * No-op telemetry stub. Never sends filenames, checksums, IP addresses, or file bytes.
 * If you later attach a rate-limit RPC or anonymous counter table, invoke it here.
 */
export async function reportAnonymousEvent(
  payload: AnonymousTelemetryPayload
): Promise<void> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return;
  }

  // Intentionally a no-op stub for MVP to guarantee zero unexpected network writes.
  void payload;
}
