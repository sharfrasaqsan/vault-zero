import { ShieldCheck } from "lucide-react";

interface EphemeralBadgeProps {
  compact?: boolean;
}

export function EphemeralBadge({ compact = false }: EphemeralBadgeProps) {
  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold-soft px-3 py-1 text-xs font-medium text-gold">
        <ShieldCheck className="h-3.5 w-3.5" />
        Zero-Storage / Ephemeral
      </span>
    );
  }

  return (
    <div
      role="status"
      aria-label="Zero-Storage Ephemeral guarantee"
      className="flex flex-col gap-2 rounded-xl border border-gold/35 bg-gold-soft p-4 sm:flex-row sm:items-start sm:gap-3"
    >
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-gold/40 bg-surface text-gold">
        <ShieldCheck className="h-4.5 w-4.5" />
      </div>
      <div className="space-y-1 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-gold">
            Zero-Storage / Ephemeral
          </span>
          <span className="rounded bg-surface/80 px-1.5 py-0.5 font-mono text-[11px] text-muted">
            LOCAL MEMORY ONLY
          </span>
        </div>
        <p className="leading-relaxed text-foreground/90">
          Your files are processed strictly inside browser memory (or streamed
          without disk persistence). They are{" "}
          <strong className="font-semibold">never uploaded</strong>, never
          saved to Supabase Storage or any database, and require no login.
        </p>
      </div>
    </div>
  );
}
