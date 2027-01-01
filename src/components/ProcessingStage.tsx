"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, FastForward, Loader2, ShieldCheck } from "lucide-react";

interface ProcessingStageProps {
  /** Whether the underlying conversion is finished and ready to reveal */
  ready: boolean;
  /** Optional live preview image Object URL */
  previewUrl?: string | null;
  previewAlt?: string;
  /** Minimum dwell time in ms (default 3000, capped at 4000) */
  minDwellMs?: number;
  /** Called once the staged preview completes (or user clicks Skip wait) */
  onComplete: () => void;
}

const STAGES = [
  { id: 0, label: "Inspecting in browser" },
  { id: 1, label: "Optimizing locally" },
  { id: 2, label: "Ready to download" },
] as const;

export function ProcessingStage({
  ready,
  previewUrl,
  previewAlt = "File preview",
  minDwellMs = 3000,
  onComplete,
}: ProcessingStageProps) {
  const safeDwell = Math.min(4000, Math.max(800, minDwellMs));
  const [stageIndex, setStageIndex] = useState(0);
  const [dwellDone, setDwellDone] = useState(false);
  const completedRef = useRef(false);

  const triggerComplete = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    const t1 = window.setTimeout(
      () => setStageIndex(1),
      Math.round(safeDwell * 0.35)
    );
    const t2 = window.setTimeout(
      () => setStageIndex(2),
      Math.round(safeDwell * 0.8)
    );
    const t3 = window.setTimeout(() => setDwellDone(true), safeDwell);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [safeDwell]);

  useEffect(() => {
    if (ready && dwellDone) {
      triggerComplete();
    }
  }, [ready, dwellDone, triggerComplete]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-4 rounded-xl border border-accent/30 bg-surface-elevated p-5 sm:flex-row sm:items-center"
    >
      {previewUrl ? (
        <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl border border-border-subtle bg-surface sm:h-36 sm:w-36">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt={previewAlt}
            className="h-full w-full object-cover opacity-85"
          />
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="vz-scan-line h-8 w-full bg-gradient-to-b from-transparent via-accent/35 to-transparent" />
          </div>
        </div>
      ) : (
        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-accent/25 bg-accent-soft text-accent">
          <ShieldCheck className="h-8 w-8" />
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="vz-scan-line h-6 w-full bg-gradient-to-b from-transparent via-accent/30 to-transparent" />
          </div>
        </div>
      )}

      <div className="min-w-0 flex-1 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-foreground">
            Processing locally in memory
          </p>
          {ready && !dwellDone && (
            <button
              type="button"
              onClick={triggerComplete}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:border-accent/50 hover:text-accent"
            >
              <FastForward className="h-3 w-3" />
              Skip wait
            </button>
          )}
        </div>

        <ol className="space-y-1.5">
          {STAGES.map((stage) => {
            const done = stage.id < stageIndex || (stage.id === 2 && ready && dwellDone);
            const active = stage.id === stageIndex && !done;

            return (
              <li
                key={stage.id}
                className={`flex items-center gap-2 text-xs transition-colors ${
                  done
                    ? "text-success"
                    : active
                      ? "font-medium text-foreground"
                      : "text-muted/70"
                }`}
              >
                {done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : active ? (
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-accent" />
                ) : (
                  <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-border-subtle" />
                )}
                <span>{stage.label}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
