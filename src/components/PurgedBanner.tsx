import { CheckCircle2, X } from "lucide-react";

interface PurgedBannerProps {
  filename?: string;
  onDismiss?: () => void;
}

export function PurgedBanner({ filename, onDismiss }: PurgedBannerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-start justify-between gap-3 rounded-xl border border-success/30 border-l-4 border-l-success bg-surface px-4 py-3"
    >
      <div className="flex items-start gap-2.5">
        <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-success" />
        <div className="space-y-0.5 text-sm">
          <p className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
            Purged from memory
            <span className="rounded bg-success-soft px-1.5 py-0.5 font-mono text-[10px] font-medium text-success">
              RAM CLEARED
            </span>
          </p>
          <p className="text-xs text-muted">
            {filename ? (
              <>
                <span className="font-mono text-foreground">{filename}</span>{" "}
                was downloaded.{" "}
              </>
            ) : null}
            Object URLs revoked and file references cleared from browser state.
          </p>
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss purged notice"
          className="cursor-pointer rounded-md p-1 text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
