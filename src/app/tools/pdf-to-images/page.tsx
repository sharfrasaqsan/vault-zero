"use client";

import { useCallback, useState } from "react";
import { Download, FileOutput, Loader2, Trash2 } from "lucide-react";
import { EphemeralBadge } from "@/components/EphemeralBadge";
import { FileDropzone } from "@/components/FileDropzone";
import { ChecksumPreview } from "@/components/ChecksumPreview";
import { PurgedBanner } from "@/components/PurgedBanner";
import { CollapsibleSection } from "@/components/CollapsibleSection";
import { ProcessingStage } from "@/components/ProcessingStage";
import {
  ERROR_MESSAGES,
  IMAGE_FORMAT_OPTIONS,
  MAX_FILE_SIZE_MB,
  type SupportedImageMime,
} from "@/lib/converters/constants";
import { validatePdfFile } from "@/lib/converters/validation";
import { computeSha256, formatBytes } from "@/lib/converters/hash";
import { EncryptedPdfError, parsePageRange } from "@/lib/converters/pdfTools";
import {
  MAX_RENDER_PAGES,
  getPdfRenderPageCount,
  renderPdfToImagesInMemory,
  type PdfRenderScale,
} from "@/lib/converters/pdfToImages";
import { reportAnonymousEvent } from "@/lib/supabase/client";
import { useEphemeralOutput } from "@/hooks/useEphemeralOutput";

interface PdfRenderMeta {
  pageCount: number;
  isZip: boolean;
  cappedWarning: boolean;
}

const SCALE_OPTIONS: Array<{ value: PdfRenderScale; label: string }> = [
  { value: 1, label: "1× (Fast)" },
  { value: 1.5, label: "1.5× (Balanced)" },
  { value: 2, label: "2× (Crisp)" },
];

export default function PdfToImagesPage() {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [sourceHash, setSourceHash] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const [targetMime, setTargetMime] = useState<SupportedImageMime>("image/png");
  const [scale, setScale] = useState<PdfRenderScale>(1.5);
  const [quality, setQuality] = useState<number>(0.85);
  const [pageRange, setPageRange] = useState<string>("");

  const [showStage, setShowStage] = useState(false);
  const [conversionReady, setConversionReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    output,
    purgedFilename,
    setEphemeralOutput,
    clearOutput,
    downloadAndPurge,
    dismissPurged,
    setPurgedFilename,
  } = useEphemeralOutput<PdfRenderMeta>();

  const clearMemory = () => {
    setSourceFile(null);
    setTotalPages(0);
    setSourceHash("");
    setPageRange("");
    setShowStage(false);
    setConversionReady(false);
    setError(null);
    clearOutput("");
  };

  const handleFilesSelected = async (files: File[]) => {
    const file = files[0];
    if (!file) return;

    clearOutput();
    setPurgedFilename(null);
    setShowStage(false);
    setConversionReady(false);
    setError(null);

    const validation = await validatePdfFile(file);
    if (!validation.valid) {
      setSourceFile(null);
      setTotalPages(0);
      setSourceHash("");
      setError(validation.error ?? ERROR_MESSAGES.magicBytesMismatch);
      return;
    }

    setLoading(true);
    try {
      const [pages, digest] = await Promise.all([
        getPdfRenderPageCount(file),
        computeSha256(file),
      ]);
      setSourceFile(file);
      setTotalPages(pages);
      setSourceHash(digest);
      setPageRange(pages > MAX_RENDER_PAGES ? `1-${MAX_RENDER_PAGES}` : "");
    } catch (err) {
      setSourceFile(null);
      setTotalPages(0);
      setSourceHash("");
      setError(
        err instanceof EncryptedPdfError
          ? ERROR_MESSAGES.pdfEncrypted
          : ERROR_MESSAGES.pdfInvalid
      );
    } finally {
      setLoading(false);
    }
  };

  const selectedOption =
    IMAGE_FORMAT_OPTIONS.find((opt) => opt.mime === targetMime) ??
    IMAGE_FORMAT_OPTIONS[2];

  const handleStageComplete = useCallback(() => {
    setShowStage(false);
  }, []);

  const handleRender = async () => {
    if (!sourceFile) return;

    setError(null);
    clearOutput();

    let indices: number[] | undefined;
    let cappedWarning = false;

    if (pageRange.trim()) {
      const parsed = parsePageRange(pageRange, totalPages);
      if (!parsed) {
        setError(ERROR_MESSAGES.pdfRangeInvalid(totalPages));
        return;
      }
      if (parsed.length > MAX_RENDER_PAGES) cappedWarning = true;
      indices = parsed;
    } else if (totalPages > MAX_RENDER_PAGES) {
      cappedWarning = true;
    }

    setConversionReady(false);
    setShowStage(true);
    try {
      const result = await renderPdfToImagesInMemory(sourceFile, {
        targetMime,
        scale,
        quality,
        zeroBasedPageIndices: indices,
      });

      const sha256 = await computeSha256(result.blob);
      setEphemeralOutput({
        blob: result.blob,
        filename: result.filename,
        sha256,
        meta: {
          pageCount: result.pageCount,
          isZip: result.isZip,
          cappedWarning,
        },
      });
      setConversionReady(true);

      void reportAnonymousEvent({
        tool: "pdf-to-images",
        outputFormat: result.isZip
          ? `zip:${selectedOption.ext}`
          : selectedOption.ext,
      });
    } catch (err) {
      setShowStage(false);
      setConversionReady(false);
      setPurgedFilename(null);
      setError(
        err instanceof EncryptedPdfError
          ? ERROR_MESSAGES.pdfEncrypted
          : ERROR_MESSAGES.pdfInvalid
      );
    }
  };

  const handleDownload = () => {
    downloadAndPurge(() => {
      setSourceFile(null);
      setTotalPages(0);
      setSourceHash("");
      setPageRange("");
      setShowStage(false);
      setConversionReady(false);
      setError(null);
    });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          PDF to Images
        </h1>
        <p className="text-sm text-muted">
          Drop a PDF, pick an image format, and render pages locally.
        </p>
      </div>

      <EphemeralBadge />

      {purgedFilename !== null && !error && (
        <PurgedBanner
          filename={purgedFilename || undefined}
          onDismiss={dismissPurged}
        />
      )}

      {!sourceFile ? (
        <div className="space-y-4">
          <FileDropzone
            accept="application/pdf"
            title="Drop a PDF file here or click to select"
            subtitle={`Max ${MAX_FILE_SIZE_MB} MB · Up to ${MAX_RENDER_PAGES} pages per run`}
            error={error}
            onFilesSelected={handleFilesSelected}
          />
          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              Opening PDF in browser memory...
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {sourceFile.name}
              </p>
              <p className="font-mono text-xs text-muted">
                {totalPages} {totalPages === 1 ? "page" : "pages"} ·{" "}
                {formatBytes(sourceFile.size)}
              </p>
            </div>
            <button
              type="button"
              onClick={clearMemory}
              className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-danger/50 hover:text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-muted">Format</span>
              <div className="inline-flex gap-1.5">
                {IMAGE_FORMAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.mime}
                    type="button"
                    onClick={() => setTargetMime(opt.mime)}
                    className={`cursor-pointer rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      targetMime === opt.mime
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border-subtle bg-surface-elevated text-muted hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleRender()}
              disabled={showStage}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              <FileOutput className="h-4 w-4" />
              Render
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-danger/35 bg-danger-soft p-3 text-sm"
            >
              <p className="font-medium text-danger">{error}</p>
            </div>
          )}

          {showStage && (
            <ProcessingStage
              ready={conversionReady}
              onComplete={handleStageComplete}
            />
          )}

          {!showStage && output && (
            <div className="flex flex-col justify-between gap-4 rounded-xl border border-accent/35 bg-surface-elevated p-5 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  Ready: <span className="font-mono">{output.filename}</span>
                </p>
                <p className="font-mono text-xs text-muted">
                  {output.meta.pageCount}{" "}
                  {output.meta.pageCount === 1 ? "page" : "pages"}
                  {output.meta.isZip ? " (ZIP)" : ""} ·{" "}
                  {formatBytes(output.blob.size)}
                </p>
                {output.meta.cappedWarning && (
                  <p className="text-xs text-warning">
                    Capped at the first {MAX_RENDER_PAGES} selected pages to
                    protect memory.
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
              >
                <Download className="h-4 w-4" />
                Download &amp; Purge Memory
              </button>
            </div>
          )}

          <CollapsibleSection title="Advanced options">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted">Render scale</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {SCALE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setScale(opt.value)}
                      className={`cursor-pointer rounded-lg border px-1.5 py-2 text-[11px] font-semibold transition-colors ${
                        scale === opt.value
                          ? "border-accent bg-accent-soft text-accent"
                          : "border-border-subtle bg-surface text-muted hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="pdf-img-quality"
                    className="font-medium text-muted"
                  >
                    Quality
                  </label>
                  <span className="font-mono text-foreground">
                    {selectedOption.supportsLossyQuality
                      ? `${Math.round(quality * 100)}%`
                      : "Lossless"}
                  </span>
                </div>
                <input
                  id="pdf-img-quality"
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={quality}
                  disabled={!selectedOption.supportsLossyQuality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  className="w-full accent-accent disabled:opacity-40"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="pdf-render-range"
                  className="block text-xs font-medium text-muted"
                >
                  Page range (optional)
                </label>
                <input
                  id="pdf-render-range"
                  type="text"
                  placeholder={`All (1-${Math.min(totalPages, MAX_RENDER_PAGES)})`}
                  value={pageRange}
                  onChange={(e) => setPageRange(e.target.value)}
                  className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            {sourceHash && (
              <ChecksumPreview
                label="Source SHA-256 checksum"
                hash={sourceHash}
              />
            )}

            {output && (
              <ChecksumPreview
                label="Output SHA-256 checksum"
                hash={output.sha256}
              />
            )}
          </CollapsibleSection>
        </div>
      )}
    </div>
  );
}
