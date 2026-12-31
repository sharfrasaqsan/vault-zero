import { NextResponse, connection } from "next/server";

export async function GET() {
  // Ensure fresh runtime evaluation under Next.js cacheComponents: true
  await connection();

  return NextResponse.json(
    {
      status: "ok",
      service: "vault-zero",
      mode: "zero-storage-ephemeral",
      storageEnabled: false,
      authRequired: false,
      supabaseTelemetryConfigured: Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ),
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}
