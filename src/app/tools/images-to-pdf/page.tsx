"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Download,
  FilePlus2,
  Loader2,
  Trash2,
} from "lucide-react";
import { EphemeralBadge } from "@/components/EphemeralBadge";
import { FileDropzone } from "@/components/FileDropzone";
import { ChecksumPreview } from "@/components/ChecksumPreview";
import { PurgedBanner } from "@/components/PurgedBanner";
import {
  ERROR_MESSAGES,
  MAX_FILE_SIZE_MB,
} from "@/lib/converters/constants";
import { validateImageFile } from "@/lib/converters/validation";
import { computeSha256, formatBytes } from "@/lib/converters/hash";
import {
  imagesToPdfInMemory,
  type PdfMarginOption,
  type PdfOrientationOption,
  type PdfPageSizeOption,
} from "@/lib/converters/imagesToPdf";
import { reportAnonymousEvent } from "@/lib/supabase/client";
import { useEphemeralOutput } from "@/hooks/useEphemeralOutput";

interface QueuedImage {
  id: string;
  file: File;
  mime: string;
}

interface RejectedFile {
  filename: string;
  reason: string;
}

interface PdfOutputMeta {
  pageCount: number;
}

export default function ImagesToPdfPage() {
  const [queuedImages, setQueuedImages] = useState<QueuedImage[]>([]);
  const [rejectedFiles, setRejectedFiles] = useState<RejectedFile[]>([]);
  const [pageSize, setPageSize] = useState<PdfPageSizeOption>("a4");
  const [orientation, setOrientation] = useState<PdfOrientationOption>("auto");
  const [margin, setMargin] = useState<PdfMarginOption>("small");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    output,
    purgedFilename,
    setEphemeralOutput,
    clearOutput,
    downloadAndPurge,
    dismissPurged,
    setPurgedFilename,
  } = useEphemeralOutput<PdfOutputMeta>();

  const clearMemory = () => {
    clearOutput("");
    setQueuedImages([]);
    setRejectedFiles([]);
    setError(null);
  };

  const handleFilesSelected = async (files: File[]) => {
    setError(null);
    setRejectedFiles([]);
    setPurgedFilename(null);
    clearOutput();

    const accepted: QueuedImage[] = [];
    const rejected: RejectedFile[] = [];

    for (const file of files) {
      const validation = await validateImageFile(file);
      if (!validation.valid || !validation.detectedMime) {
        rejected.push({
          filename: file.name,
          reason: validation.error ?? ERROR_MESSAGES.magicBytesMismatch,
        });
        continue;
      }

      accepted.push({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        mime: validation.detectedMime,
      });
    }

    if (rejected.length > 0) {
      setRejectedFiles(rejected);
    }

    if (accepted.length > 0) {
      setQueuedImages((prev) => [...prev, ...accepted]);
    }
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= queuedImages.length) return;
    clearOutput();
    setQueuedImages((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const removeItem = (id: string) => {
    clearOutput();
    setQueuedImages((prev) => prev.filter((item) => item.id !== id));
  };

  const handleGenerate = async () => {
    if (queuedImages.length === 0) return;

    setError(null);
    clearOutput();
    setProcessing(true);

    try {
      const result = await imagesToPdfInMemory(
        queuedImages.map((item) => item.file),
        {
          pageSize,
          orientation,
          margin,
        }
      );

      const sha256 = await computeSha256(result.blob);
      setEphemeralOutput({
        blob: result.blob,
        filename: "vaultzero-images.pdf",
        sha256,
        meta: {
          pageCount: result.pageCount,
        },
      });

      void reportAnonymousEvent({
        tool: "images-to-pdf",
        outputFormat: "pdf",
      });
    } catch {
      setError(ERROR_MESSAGES.decodeError);
    } finally {
      setProcessing(false);
    }
  };

  const handleDownload = () => {
    downloadAndPurge(() => {
      setQueuedImages([]);
      setRejectedFiles([]);
      setError(null);
    });
  };

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          Images to PDF Converter
        </h1>
        <p className="text-sm text-muted">
          Combine PNG, JPEG, and WebP images into a single PDF directly inside
          browser memory using{" "}
          <span className="font-mono text-foreground">pdf-lib</span>. Max{" "}
          {MAX_FILE_SIZE_MB} MB per image.
        </p>
      </div>

      <EphemeralBadge />

      {purgedFilename !== null && (
        <PurgedBanner
          filename={purgedFilename || undefined}
          onDismiss={dismissPurged}
        />
      )}

      <FileDropzone
        accept="image/png,image/jpeg,image/webp"
        multiple
        title="Drop images here or click to select (PNG, JPEG, WebP)"
        subtitle={`Magic-byte verified · Max ${MAX_FILE_SIZE_MB} MB per image · WebP auto-converted in memory`}
        error={error}
        onFilesSelected={handleFilesSelected}
      />

      {rejectedFiles.length > 0 && (
        <div
          role="alert"
          className="space-y-2 rounded-xl border border-danger/35 bg-danger-soft p-4"
        >
          <p className="flex items-center gap-2 text-sm font-semibold text-danger">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {rejectedFiles.length} file{rejectedFiles.length === 1 ? "" : "s"}{" "}
            rejected
          </p>
          <ul className="space-y-1.5 text-xs">
            {rejectedFiles.map((item, idx) => (
              <li
                key={`${item.filename}-${idx}`}
                className="rounded-lg border border-danger/20 bg-surface/60 p-2"
              >
                <p className="font-mono font-medium text-foreground">
                  {item.filename}
                </p>
                <p className="mt-0.5 text-danger">{item.reason}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {queuedImages.length > 0 && (
        <div className="space-y-6 rounded-2xl border border-border-subtle bg-surface p-6">
          {/* Header & Clear */}
          <div className="flex items-center justify-between gap-2 border-b border-border-subtle pb-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Images queued ({queuedImages.length})
              </h2>
              <p className="font-mono text-xs text-muted">
                Total input:{" "}
                {formatBytes(
                  queuedImages.reduce((sum, item) => sum + item.file.size, 0)
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={clearMemory}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-danger/50 hover:text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear all
            </button>
          </div>

          {/* Reorderable Image List */}
          <ul className="max-h-72 space-y-2 overflow-auto pr-1">
            {queuedImages.map((item, idx) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-elevated px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {idx + 1}. {item.file.name}
                  </p>
                  <p className="font-mono text-xs text-muted">
                    {item.mime.replace("image/", "").toUpperCase()} ·{" "}
                    {formatBytes(item.file.size)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveItem(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move up"
                    className="cursor-pointer rounded-md p-1.5 text-muted hover:bg-surface hover:text-foreground disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(idx, 1)}
                    disabled={idx === queuedImages.length - 1}
                    aria-label="Move down"
                    className="cursor-pointer rounded-md p-1.5 text-muted hover:bg-surface hover:text-foreground disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label="Remove image"
                    className="cursor-pointer rounded-md p-1.5 text-muted hover:bg-surface hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {/* PDF Layout Controls */}
          <div className="grid gap-5 sm:grid-cols-3">
            <div className="space-y-2">
              <p className="text-xs font-medium text-muted">Page size</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { value: "a4", label: "A4" },
                    { value: "letter", label: "Letter" },
                    { value: "fit", label: "Fit" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPageSize(opt.value)}
                    className={`cursor-pointer rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                      pageSize === opt.value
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
              <p className="text-xs font-medium text-muted">Orientation</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { value: "auto", label: "Auto" },
                    { value: "portrait", label: "Portrait" },
                    { value: "landscape", label: "Landscape" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={pageSize === "fit"}
                    onClick={() => setOrientation(opt.value)}
                    className={`cursor-pointer rounded-lg border px-2 py-2 text-xs font-semibold transition-colors disabled:opacity-40 ${
                      orientation === opt.value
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
              <p className="text-xs font-medium text-muted">Margin</p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { value: "none", label: "None" },
                    { value: "small", label: "Small" },
                    { value: "medium", label: "Medium" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMargin(opt.value)}
                    className={`cursor-pointer rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                      margin === opt.value
                        ? "border-gold bg-gold-soft text-gold"
                        : "border-border-subtle bg-surface-elevated text-muted hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerate}
            disabled={processing}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-gold px-5 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-gold-bright disabled:opacity-60"
          >
            {processing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Building PDF in memory...
              </>
            ) : (
              <>
                <FilePlus2 className="h-4 w-4" />
                Create PDF ({queuedImages.length}{" "}
                {queuedImages.length === 1 ? "page" : "pages"})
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
                    {output.meta.pageCount === 1 ? "page" : "pages"} ·{" "}
                    {formatBytes(output.blob.size)}
                  </p>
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
