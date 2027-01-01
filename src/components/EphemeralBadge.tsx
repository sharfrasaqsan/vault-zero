import { ShieldCheck } from "lucide-react";

interface EphemeralBadgeProps {
  compact?: boolean;
}

export function EphemeralBadge({ compact = false }: EphemeralBadgeProps) {
  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-xs font-medium text-accent">
        <ShieldCheck className="h-3.5 w-3.5" />
        100% Private · Files stay on your device
      </span>
    );
  }

  return (
    <div
      role="status"
      aria-label="Privacy guarantee"
      className="flex items-center gap-3 rounded-xl border border-accent/25 border-l-4 border-l-accent bg-surface px-4 py-3 text-sm"
    >
      <ShieldCheck className="h-5 w-5 shrink-0 text-accent" />
      <p className="text-xs leading-relaxed text-muted sm:text-sm">
        <strong className="font-semibold text-foreground">100% private.</strong>{" "}
        Your files are never uploaded or saved anywhere — everything runs right
        inside your browser and clears when you download.
      </p>
    </div>
  );
}
