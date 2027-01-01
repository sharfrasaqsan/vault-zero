"use client";

import { useState } from "react";
import { Check, Copy, Fingerprint } from "lucide-react";

interface ChecksumPreviewProps {
  label?: string;
  hash: string;
  loading?: boolean;
}

export function ChecksumPreview({
  label = "Client-side SHA-256 checksum",
  hash,
  loading = false,
}: ChecksumPreviewProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!hash) return;
    try {
      await navigator.clipboard.writeText(hash);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <div className="rounded-xl border border-border-subtle bg-surface-elevated p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
          <Fingerprint className="h-3.5 w-3.5 text-accent" />
          {label}
        </span>
        {!loading && hash && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-xs text-muted transition-colors hover:bg-surface hover:text-accent"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-success" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                Copy
              </>
            )}
          </button>
        )}
      </div>
      <p className="mt-1.5 break-all font-mono text-xs leading-relaxed text-foreground">
        {loading ? "Computing SHA-256 digest in browser memory..." : hash}
      </p>
    </div>
  );
}
