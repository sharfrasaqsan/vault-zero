import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedClient: SupabaseClient | null = null;

/**
 * Optional Supabase client initialized ONLY when public env vars are provided.
 * Strictly reserved for anonymous aggregate conversion counters.
 * Zero auth gating, zero file storage, zero database persistence of user files.
 *
 * Optional SQL migration reference (run only if you want aggregate counters):
 *
 *   create table if not exists public.conversion_counters (
 *     tool text not null,
 *     output_format text not null,
 *     count bigint not null default 0,
 *     updated_at timestamptz not null default now(),
 *     primary key (tool, output_format)
 *   );
 *
 *   alter table public.conversion_counters enable row level security;
 *
 *   create or replace function public.increment_conversion_counter(
 *     p_tool text,
 *     p_format text
 *   ) returns void
 *   language plpgsql
 *   security definer
 *   set search_path = public
 *   as $$
 *   begin
 *     insert into public.conversion_counters (tool, output_format, count, updated_at)
 *     values (p_tool, p_format, 1, now())
 *     on conflict (tool, output_format)
 *     do update set
 *       count = conversion_counters.count + 1,
 *       updated_at = now();
 *   end;
 *   $$;
 *
 *   grant execute on function public.increment_conversion_counter(text, text) to anon;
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
    | "pdf-to-images"
    | "pdf-merge"
    | "pdf-split"
    | "pdf-rotate"
    | "pdf-organize"
    | "text-json"
    | "qr-tools";
  outputFormat: string;
}

/**
 * Opt-in anonymous counter RPC. Never sends filenames, checksums, IPs, or bytes.
 * Safely swallows all errors so offline or unconfigured deploys never fail.
 */
export async function reportAnonymousEvent(
  payload: AnonymousTelemetryPayload
): Promise<void> {
  const client = getOptionalSupabaseClient();
  if (!client) {
    return;
  }

  await Promise.resolve(
    client.rpc("increment_conversion_counter", {
      p_tool: payload.tool,
      p_format: payload.outputFormat,
    })
  ).catch(() => {
    // Intentionally silent: telemetry must never interrupt conversions
  });
}
