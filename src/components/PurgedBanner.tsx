import { CheckCircle2, Trash2 } from "lucide-react";

interface PurgedBannerProps {
  filename?: string;
  onDismiss?: () => void;
}

export function PurgedBanner({ filename, onDismiss }: PurgedBannerProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-start justify-between gap-3 rounded-xl border border-success/35 bg-success-soft p-4"
    >
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
        <div className="space-y-1 text-sm">
          <p className="font-semibold text-success">
            Purged from memory
          </p>
          <p className="text-foreground/85">
            {filename ? (
              <>
                <span className="font-mono text-xs">{filename}</span> was
                downloaded.{" "}
              </>
            ) : null}
            Object URLs have been revoked and file references cleared from
            browser state. Nothing was written to disk or any server.
          </p>
        </div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss purged notice"
          className="cursor-pointer rounded-md p-1 text-muted transition-colors hover:bg-surface hover:text-foreground"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
