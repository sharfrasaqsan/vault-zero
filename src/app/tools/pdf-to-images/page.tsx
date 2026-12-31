"use client";

import { useState } from "react";
import { Download, FileOutput, Loader2, Trash2 } from "lucide-react";
import { EphemeralBadge } from "@/components/EphemeralBadge";
import { FileDropzone } from "@/components/FileDropzone";
import { ChecksumPreview } from "@/components/ChecksumPreview";
import { PurgedBanner } from "@/components/PurgedBanner";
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

  const [rendering, setRendering] = useState(false);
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
    clearOutput("");
    setSourceFile(null);
    setTotalPages(0);
    setSourceHash("");
    setPageRange("");
    setError(null);
  };

  const handleFilesSelected = async (files: File[]) => {
    const file = files[0];
    if (!file) return;

    clearOutput();
    setPurgedFilename(null);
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
      if (parsed.length > MAX_RENDER_PAGES) {
        cappedWarning = true;
      }
      indices = parsed;
    } else if (totalPages > MAX_RENDER_PAGES) {
      cappedWarning = true;
    }

    setRendering(true);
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

      void reportAnonymousEvent({
        tool: "pdf-to-images",
        outputFormat: result.isZip
          ? `zip:${selectedOption.ext}`
          : selectedOption.ext,
      });
    } catch (err) {
      setError(
        err instanceof EncryptedPdfError
          ? ERROR_MESSAGES.pdfEncrypted
          : ERROR_MESSAGES.pdfInvalid
      );
    } finally {
      setRendering(false);
    }
  };

  const handleDownload = () => {
    downloadAndPurge(() => {
      setSourceFile(null);
      setTotalPages(0);
      setSourceHash("");
      setPageRange("");
      setError(null);
    });
  };

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          PDF to Images Converter
        </h1>
        <p className="text-sm text-muted">
          Render PDF pages to PNG, JPEG, or WebP strictly inside browser memory
          using <span className="font-mono text-foreground">pdfjs-dist</span>.
          Max {MAX_FILE_SIZE_MB} MB · Up to {MAX_RENDER_PAGES} pages per run.
        </p>
      </div>

      <EphemeralBadge />

      {purgedFilename !== null && (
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
            subtitle={`%PDF signature verified · Max ${MAX_FILE_SIZE_MB} MB · Encrypted PDFs rejected safely`}
            error={error}
            onFilesSelected={handleFilesSelected}
          />
          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin text-gold" />
              Inspecting PDF &amp; computing SHA-256 in browser memory...
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6 rounded-2xl border border-border-subtle bg-surface p-6">
          {/* Source Summary */}
          <div className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-5 sm:flex-row sm:items-center">
            <div className="min-w-0 space-y-1">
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
              className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-danger/50 hover:text-danger sm:self-auto"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear from memory
            </button>
          </div>

          <ChecksumPreview
            label="Source SHA-256 checksum (before rendering)"
            hash={sourceHash}
          />

          {/* Controls */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted">Output format</p>
              <div className="grid grid-cols-3 gap-2">
                {IMAGE_FORMAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.mime}
                    type="button"
                    onClick={() => setTargetMime(opt.mime)}
                    className={`cursor-pointer rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                      targetMime === opt.mime
                        ? "border-gold bg-gold-soft text-gold"
                        : "border-border-subtle bg-surface-elevated text-muted hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted">Render scale</p>
              <div className="grid grid-cols-3 gap-2">
                {SCALE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setScale(opt.value)}
                    className={`cursor-pointer rounded-lg border px-1.5 py-2 text-[11px] font-semibold transition-colors ${
                      scale === opt.value
                        ? "border-gold bg-gold-soft text-gold"
                        : "border-border-subtle bg-surface-elevated text-muted hover:text-foreground"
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
                className="w-full accent-[#D4AF37] disabled:opacity-40"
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
                className="w-full rounded-lg border border-border-subtle bg-surface-elevated px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted/60 focus:border-gold focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-danger/35 bg-danger-soft p-3 text-sm"
            >
              <p className="font-medium text-danger">{error}</p>
            </div>
          )}

          <button
            type="button"
            onClick={handleRender}
            disabled={rendering}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gold px-5 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-gold-bright disabled:opacity-60"
          >
            {rendering ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Rendering pages in memory...
              </>
            ) : (
              <>
                <FileOutput className="h-4 w-4" />
                Render to {selectedOption.label}
              </>
            )}
          </button>

          {output && (
            <div className="space-y-4 rounded-xl border border-gold/35 bg-surface-elevated p-5">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">
                    Ready: <span className="font-mono">{output.filename}</span>
                  </p>
                  <p className="font-mono text-xs text-muted">
                    {output.meta.pageCount}{" "}
                    {output.meta.pageCount === 1 ? "page" : "pages"} rendered
                    {output.meta.isZip ? " (bundled via fflate ZIP)" : ""} ·{" "}
                    {formatBytes(output.blob.size)}
                  </p>
                  {output.meta.cappedWarning && (
                    <p className="text-xs text-gold">
                      Safely capped at the first {MAX_RENDER_PAGES} selected
                      pages to protect browser memory.
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-gold px-5 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-gold-bright"
                >
                  <Download className="h-4 w-4" />
                  Download &amp; Purge Memory
                </button>
              </div>

              <ChecksumPreview
                label="Output SHA-256 checksum"
                hash={output.sha256}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
