"use client";

import { useState } from "react";
import { Columns2, MoveHorizontal, SlidersHorizontal } from "lucide-react";

type CompareMode = "split" | "side-by-side";

interface ImageCompareViewProps {
  beforeUrl: string;
  afterUrl: string;
  beforeLabel: string;
  afterLabel: string;
  savingsText?: string;
}

/**
 * Crystal-clear Before / After comparison designed for everyday users.
 * Defaults to Side-by-Side with bold headers and checkerboard transparency backing.
 * Never revokes beforeUrl or afterUrl internally; lifecycle stays owned by the parent.
 */
export function ImageCompareView({
  beforeUrl,
  afterUrl,
  beforeLabel,
  afterLabel,
  savingsText,
}: ImageCompareViewProps) {
  const [mode, setMode] = useState<CompareMode>("split");
  const [splitPct, setSplitPct] = useState<number>(50);

  if (!beforeUrl || !afterUrl) {
    return null;
  }

  return (
    <div className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="text-sm font-semibold text-foreground">
            Compare your result
          </h3>
          {savingsText && (
            <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-semibold text-success">
              {savingsText}
            </span>
          )}
        </div>

        <div className="inline-flex rounded-xl border border-border-subtle bg-surface-elevated p-1">
          <button
            type="button"
            onClick={() => setMode("split")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === "split"
                ? "bg-surface text-accent shadow-xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Slider
          </button>
          <button
            type="button"
            onClick={() => setMode("side-by-side")}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              mode === "side-by-side"
                ? "bg-surface text-accent shadow-xs"
                : "text-muted hover:text-foreground"
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            Side-by-Side
          </button>
        </div>
      </div>

      {mode === "side-by-side" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {/* BEFORE Panel */}
          <figure className="overflow-hidden rounded-xl border border-border-subtle bg-surface-elevated">
            <div className="flex items-center justify-between border-b border-border-subtle bg-surface px-3.5 py-2">
              <span className="text-xs font-bold uppercase tracking-wide text-muted">
                Before (Original)
              </span>
              <span className="font-mono text-xs font-semibold text-foreground">
                {beforeLabel}
              </span>
            </div>
            <div className="vz-checkerboard flex h-64 items-center justify-center p-3 sm:h-72">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={beforeUrl}
                alt={`Original image: ${beforeLabel}`}
                className="max-h-full max-w-full rounded-md object-contain shadow-sm"
              />
            </div>
          </figure>

          {/* AFTER Panel */}
          <figure className="overflow-hidden rounded-xl border-2 border-accent/60 bg-surface-elevated">
            <div className="flex items-center justify-between border-b border-accent/30 bg-accent-soft px-3.5 py-2">
              <span className="text-xs font-bold uppercase tracking-wide text-accent">
                After (Converted)
              </span>
              <span className="font-mono text-xs font-semibold text-foreground">
                {afterLabel}
              </span>
            </div>
            <div className="vz-checkerboard flex h-64 items-center justify-center p-3 sm:h-72">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={afterUrl}
                alt={`Converted image: ${afterLabel}`}
                className="max-h-full max-w-full rounded-md object-contain shadow-sm"
              />
            </div>
          </figure>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="vz-checkerboard relative h-72 w-full select-none overflow-hidden rounded-xl border border-border-subtle sm:h-96">
            {/* After image (right side / base layer) */}
            <div className="absolute inset-0 flex items-center justify-center p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={afterUrl}
                alt={`After: ${afterLabel}`}
                className="max-h-full max-w-full object-contain"
                draggable={false}
              />
            </div>

            {/* Before image (left side / clipped layer) */}
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center p-2"
              style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={beforeUrl}
                alt={`Before: ${beforeLabel}`}
                className="max-h-full max-w-full object-contain"
                draggable={false}
              />
            </div>

            {/* High-contrast Vertical Divider + Handle */}
            <div
              className="pointer-events-none absolute inset-y-0 z-10 w-1 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgba(15,118,110,0.6),0_0_12px_rgba(0,0,0,0.35)]"
              style={{ left: `${splitPct}%` }}
            >
              <span className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-accent text-accent-fg shadow-lg">
                <MoveHorizontal className="h-5 w-5" />
              </span>
            </div>

            {/* Bold Corner Labels */}
            <span className="pointer-events-none absolute top-3 left-3 z-10 rounded-lg bg-slate-900/85 px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
              Before · {beforeLabel}
            </span>
            <span className="pointer-events-none absolute top-3 right-3 z-10 rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold text-accent-fg shadow-sm">
              After · {afterLabel}
            </span>

            {/* Invisible overlay scrubber for direct mouse/touch drag */}
            <input
              type="range"
              min={0}
              max={100}
              value={splitPct}
              onChange={(e) => setSplitPct(Number(e.target.value))}
              aria-label="Drag across image to compare before and after"
              className="absolute inset-0 z-20 h-full w-full cursor-ew-resize touch-none opacity-0"
            />
          </div>
        </div>
      )}
    </div>
  );
}
