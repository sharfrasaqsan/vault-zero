"use client";

import { useCallback, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Combine,
  Download,
  ListOrdered,
  Loader2,
  RotateCcw,
  RotateCw,
  Scissors,
  Trash2,
} from "lucide-react";
import { EphemeralBadge } from "@/components/EphemeralBadge";
import { FileDropzone } from "@/components/FileDropzone";
import { ChecksumPreview } from "@/components/ChecksumPreview";
import { PurgedBanner } from "@/components/PurgedBanner";
import { CollapsibleSection } from "@/components/CollapsibleSection";
import { ProcessingStage } from "@/components/ProcessingStage";
import {
  ERROR_MESSAGES,
  MAX_FILE_SIZE_MB,
} from "@/lib/converters/constants";
import { validatePdfFile } from "@/lib/converters/validation";
import { computeSha256, formatBytes } from "@/lib/converters/hash";
import {
  EncryptedPdfError,
  inspectPdfInMemory,
  mergePdfsInMemory,
  organizePdfPagesInMemory,
  parsePageRange,
  rotateAllPdfPagesInMemory,
  splitPdfInMemory,
} from "@/lib/converters/pdfTools";
import { reportAnonymousEvent } from "@/lib/supabase/client";
import { useEphemeralOutput } from "@/hooks/useEphemeralOutput";

type PdfMode = "merge" | "split" | "rotate" | "organize";

interface LoadedPdf {
  id: string;
  file: File;
  pageCount: number;
  title?: string;
  author?: string;
  sha256: string;
}

interface RejectedFile {
  filename: string;
  reason: string;
}

interface PdfOutputMeta {
  summary: string;
}

export default function PdfToolsPage() {
  const [mode, setMode] = useState<PdfMode>("merge");
  const [loadedPdfs, setLoadedPdfs] = useState<LoadedPdf[]>([]);
  const [pageRange, setPageRange] = useState<string>("1");
  const [rotationAngle, setRotationAngle] = useState<90 | 180 | 270>(90);
  const [organizeOrder, setOrganizeOrder] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [showStage, setShowStage] = useState(false);
  const [conversionReady, setConversionReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rejectedFiles, setRejectedFiles] = useState<RejectedFile[]>([]);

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
    setLoadedPdfs([]);
    setShowStage(false);
    setConversionReady(false);
    setError(null);
    setRejectedFiles([]);
    setPageRange("1");
    setOrganizeOrder([]);
    clearOutput("");
  };

  const switchMode = (nextMode: PdfMode) => {
    if (nextMode === mode) return;
    clearOutput();
    setMode(nextMode);
    setLoadedPdfs([]);
    setOrganizeOrder([]);
    setShowStage(false);
    setConversionReady(false);
    setError(null);
    setRejectedFiles([]);
    setPurgedFilename(null);
    setPageRange("1");
  };

  const handleFilesSelected = async (files: File[]) => {
    setError(null);
    setRejectedFiles([]);
    setPurgedFilename(null);
    setShowStage(false);
    setConversionReady(false);
    clearOutput();
    setLoading(true);

    try {
      const incoming = mode === "merge" ? files : [files[0]];
      const accepted: LoadedPdf[] = [];
      const rejected: RejectedFile[] = [];

      for (const file of incoming) {
        const validation = await validatePdfFile(file);
        if (!validation.valid) {
          rejected.push({
            filename: file.name,
            reason: validation.error ?? ERROR_MESSAGES.magicBytesMismatch,
          });
          continue;
        }

        try {
          const [info, sha256] = await Promise.all([
            inspectPdfInMemory(file),
            computeSha256(file),
          ]);
          accepted.push({
            id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            file,
            pageCount: info.pageCount,
            title: info.title,
            author: info.author,
            sha256,
          });
        } catch (err) {
          rejected.push({
            filename: file.name,
            reason:
              err instanceof EncryptedPdfError
                ? ERROR_MESSAGES.pdfEncrypted
                : ERROR_MESSAGES.pdfInvalid,
          });
        }
      }

      if (rejected.length > 0) setRejectedFiles(rejected);

      if (accepted.length > 0) {
        if (mode === "merge") {
          setLoadedPdfs((prev) => [...prev, ...accepted]);
        } else {
          setLoadedPdfs([accepted[0]]);
          setOrganizeOrder(
            Array.from({ length: accepted[0].pageCount }, (_, i) => i)
          );
          setPageRange(
            accepted[0].pageCount > 1
              ? `1-${Math.min(2, accepted[0].pageCount)}`
              : "1"
          );
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= loadedPdfs.length) return;
    setLoadedPdfs((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const removeItem = (id: string) => {
    clearOutput();
    setLoadedPdfs((prev) => prev.filter((item) => item.id !== id));
    if (mode === "organize") {
      setOrganizeOrder([]);
    }
  };

  const moveOrganizePage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= organizeOrder.length) return;
    clearOutput();
    setOrganizeOrder((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const deleteOrganizePage = (index: number) => {
    clearOutput();
    setOrganizeOrder((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleStageComplete = useCallback(() => {
    setShowStage(false);
  }, []);

  const handleProcess = async () => {
    setError(null);
    clearOutput();

    if (mode === "merge") {
      if (loadedPdfs.length < 2) {
        setError(ERROR_MESSAGES.pdfMinFilesForMerge);
        return;
      }

      setConversionReady(false);
      setShowStage(true);
      try {
        const blob = await mergePdfsInMemory(loadedPdfs.map((p) => p.file));
        const sha256 = await computeSha256(blob);
        const totalPages = loadedPdfs.reduce((sum, p) => sum + p.pageCount, 0);
        setEphemeralOutput({
          blob,
          filename: "vaultzero-merged.pdf",
          sha256,
          meta: {
            summary: `${loadedPdfs.length} PDFs merged · ${totalPages} total pages`,
          },
        });
        setConversionReady(true);
        void reportAnonymousEvent({ tool: "pdf-merge", outputFormat: "pdf" });
      } catch (err) {
        setShowStage(false);
        setConversionReady(false);
        setError(
          err instanceof EncryptedPdfError
            ? ERROR_MESSAGES.pdfEncrypted
            : ERROR_MESSAGES.pdfInvalid
        );
      }
      return;
    }

    const single = loadedPdfs[0];
    if (!single) return;

    if (mode === "rotate") {
      setConversionReady(false);
      setShowStage(true);
      try {
        const blob = await rotateAllPdfPagesInMemory(single.file, rotationAngle);
        const sha256 = await computeSha256(blob);
        const base = single.file.name.replace(/\.pdf$/i, "");
        setEphemeralOutput({
          blob,
          filename: `${base}-rotated-${rotationAngle}.pdf`,
          sha256,
          meta: {
            summary: `${single.pageCount} pages rotated ${rotationAngle}° clockwise`,
          },
        });
        setConversionReady(true);
        void reportAnonymousEvent({ tool: "pdf-rotate", outputFormat: "pdf" });
      } catch (err) {
        setShowStage(false);
        setConversionReady(false);
        setError(
          err instanceof EncryptedPdfError
            ? ERROR_MESSAGES.pdfEncrypted
            : ERROR_MESSAGES.pdfInvalid
        );
      }
      return;
    }

    if (mode === "organize") {
      if (organizeOrder.length === 0) {
        setError("Keep at least 1 page before exporting the organized PDF.");
        return;
      }

      setConversionReady(false);
      setShowStage(true);
      try {
        const blob = await organizePdfPagesInMemory(single.file, organizeOrder);
        const sha256 = await computeSha256(blob);
        const base = single.file.name.replace(/\.pdf$/i, "");
        setEphemeralOutput({
          blob,
          filename: `${base}-organized.pdf`,
          sha256,
          meta: {
            summary: `${organizeOrder.length} page${organizeOrder.length === 1 ? "" : "s"} saved`,
          },
        });
        setConversionReady(true);
        void reportAnonymousEvent({
          tool: "pdf-organize",
          outputFormat: "pdf",
        });
      } catch (err) {
        setShowStage(false);
        setConversionReady(false);
        setError(
          err instanceof EncryptedPdfError
            ? ERROR_MESSAGES.pdfEncrypted
            : ERROR_MESSAGES.pdfInvalid
        );
      }
      return;
    }

    const indices = parsePageRange(pageRange, single.pageCount);
    if (!indices) {
      setError(ERROR_MESSAGES.pdfRangeInvalid(single.pageCount));
      return;
    }

    setConversionReady(false);
    setShowStage(true);
    try {
      const blob = await splitPdfInMemory(single.file, indices);
      const sha256 = await computeSha256(blob);
      const base = single.file.name.replace(/\.pdf$/i, "");
      setEphemeralOutput({
        blob,
        filename: `${base}-split.pdf`,
        sha256,
        meta: {
          summary: `${indices.length} page${indices.length === 1 ? "" : "s"} extracted`,
        },
      });
      setConversionReady(true);
      void reportAnonymousEvent({ tool: "pdf-split", outputFormat: "pdf" });
    } catch (err) {
      setShowStage(false);
      setConversionReady(false);
      setError(
        err instanceof EncryptedPdfError
          ? ERROR_MESSAGES.pdfEncrypted
          : ERROR_MESSAGES.pdfInvalid
      );
    }
  };

  const handleDownload = () => {
    downloadAndPurge(() => {
      setLoadedPdfs([]);
      setShowStage(false);
      setConversionReady(false);
      setError(null);
      setRejectedFiles([]);
      setPageRange("1");
    });
  };

  const totalQueuedPages = loadedPdfs.reduce((sum, p) => sum + p.pageCount, 0);
  const totalQueuedBytes = loadedPdfs.reduce((sum, p) => sum + p.file.size, 0);
  const showLargeMergeWarning =
    mode === "merge" &&
    (totalQueuedPages > 100 || totalQueuedBytes > 30 * 1024 * 1024);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          PDF Merge, Split &amp; Rotate
        </h1>
        <p className="text-sm text-muted">
          Combine, extract pages, or rotate PDFs locally in browser memory.
        </p>
      </div>

      <EphemeralBadge />

      <div className="inline-flex flex-wrap rounded-xl border border-border-subtle bg-surface p-1">
        <button
          type="button"
          onClick={() => switchMode("merge")}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
            mode === "merge"
              ? "bg-accent-soft text-accent"
              : "text-muted hover:text-foreground"
          }`}
        >
          <Combine className="h-3.5 w-3.5" />
          Merge PDFs
        </button>
        <button
          type="button"
          onClick={() => switchMode("split")}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
            mode === "split"
              ? "bg-accent-soft text-accent"
              : "text-muted hover:text-foreground"
          }`}
        >
          <Scissors className="h-3.5 w-3.5" />
          Split PDF
        </button>
        <button
          type="button"
          onClick={() => switchMode("rotate")}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
            mode === "rotate"
              ? "bg-accent-soft text-accent"
              : "text-muted hover:text-foreground"
          }`}
        >
          <RotateCw className="h-3.5 w-3.5" />
          Rotate Pages
        </button>
        <button
          type="button"
          onClick={() => switchMode("organize")}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
            mode === "organize"
              ? "bg-accent-soft text-accent"
              : "text-muted hover:text-foreground"
          }`}
        >
          <ListOrdered className="h-3.5 w-3.5" />
          Organize
        </button>
      </div>

      {purgedFilename !== null && !error && (
        <PurgedBanner
          filename={purgedFilename || undefined}
          onDismiss={dismissPurged}
        />
      )}

      <FileDropzone
        accept="application/pdf"
        multiple={mode === "merge"}
        title={
          mode === "merge"
            ? "Drop PDF files to merge (2 or more)"
            : mode === "split"
              ? "Drop a PDF file to split"
              : "Drop a PDF file to rotate all pages"
        }
        subtitle={`Max ${MAX_FILE_SIZE_MB} MB per file`}
        error={error}
        onFilesSelected={handleFilesSelected}
      />

      {rejectedFiles.length > 0 && (
        <div
          role="alert"
          className="space-y-2 rounded-xl border border-danger/35 bg-danger-soft p-3.5"
        >
          <p className="flex items-center gap-2 text-xs font-semibold text-danger">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {rejectedFiles.length} file{rejectedFiles.length === 1 ? "" : "s"}{" "}
            rejected
          </p>
          <ul className="space-y-1 text-xs">
            {rejectedFiles.map((item, idx) => (
              <li key={`${item.filename}-${idx}`}>
                <span className="font-mono font-medium text-foreground">
                  {item.filename}:
                </span>{" "}
                <span className="text-danger">{item.reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-sm text-muted">
          <Loader2 className="h-4 w-4 animate-spin text-accent" />
          Opening PDF in browser memory...
        </div>
      )}

      {loadedPdfs.length > 0 && (
        <div className="space-y-5 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              {mode === "merge"
                ? `${loadedPdfs.length} PDF${loadedPdfs.length === 1 ? "" : "s"} queued`
                : loadedPdfs[0].file.name}
            </h2>
            <button
              type="button"
              onClick={clearMemory}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-danger/50 hover:text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear all
            </button>
          </div>

          {showLargeMergeWarning && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl border border-warning/35 bg-warning-soft p-3.5 text-xs text-foreground"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              <p>
                Large merge queued ({totalQueuedPages} pages,{" "}
                {formatBytes(totalQueuedBytes)}). Merging runs in browser RAM
                and may be slow on mobile devices.
              </p>
            </div>
          )}

          <ul className="space-y-2">
            {loadedPdfs.map((item, idx) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-elevated px-4 py-2.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {mode === "merge" ? `${idx + 1}. ` : ""}
                    {item.file.name}
                  </p>
                  <p className="font-mono text-xs text-muted">
                    {item.pageCount} {item.pageCount === 1 ? "page" : "pages"} ·{" "}
                    {formatBytes(item.file.size)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {mode === "merge" && (
                    <>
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
                        disabled={idx === loadedPdfs.length - 1}
                        aria-label="Move down"
                        className="cursor-pointer rounded-md p-1.5 text-muted hover:bg-surface hover:text-foreground disabled:opacity-30"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label="Remove file"
                    className="cursor-pointer rounded-md p-1.5 text-muted hover:bg-surface hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {mode === "split" && (
            <div className="space-y-1.5">
              <label
                htmlFor="page-range"
                className="block text-xs font-medium text-muted"
              >
                Pages to extract (1–{loadedPdfs[0].pageCount}, e.g.{" "}
                <span className="font-mono">1-2, 4</span>)
              </label>
              <input
                id="page-range"
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder="1-2, 4"
                className="w-full max-w-xs rounded-lg border border-border-subtle bg-surface-elevated px-3 py-2 font-mono text-sm text-foreground focus:border-accent focus:outline-none"
              />
            </div>
          )}

          {mode === "rotate" && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted">
                Rotate clockwise
              </p>
              <div className="inline-flex gap-2">
                {([90, 180, 270] as const).map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() => setRotationAngle(deg)}
                    className={`cursor-pointer rounded-lg border px-4 py-2 font-mono text-xs font-semibold transition-colors ${
                      rotationAngle === deg
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border-subtle bg-surface-elevated text-muted hover:text-foreground"
                    }`}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === "organize" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-muted">
                  Reorder or delete pages ({organizeOrder.length} of{" "}
                  {loadedPdfs[0].pageCount} kept)
                </p>
                <button
                  type="button"
                  onClick={() => {
                    clearOutput();
                    setOrganizeOrder(
                      Array.from(
                        { length: loadedPdfs[0].pageCount },
                        (_, i) => i
                      )
                    );
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border-subtle px-2.5 py-1 text-xs text-muted transition-colors hover:border-accent/50 hover:text-accent"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset order
                </button>
              </div>

              <ul className="max-h-64 space-y-1.5 overflow-auto pr-1">
                {organizeOrder.map((origIdx, pos) => (
                  <li
                    key={`${origIdx}-${pos}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface-elevated px-3 py-2 text-xs"
                  >
                    <span className="font-medium text-foreground">
                      Page {origIdx + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveOrganizePage(pos, -1)}
                        disabled={pos === 0}
                        aria-label={`Move page ${origIdx + 1} up`}
                        className="cursor-pointer rounded p-1 text-muted hover:bg-surface hover:text-foreground disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveOrganizePage(pos, 1)}
                        disabled={pos === organizeOrder.length - 1}
                        aria-label={`Move page ${origIdx + 1} down`}
                        className="cursor-pointer rounded p-1 text-muted hover:bg-surface hover:text-foreground disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteOrganizePage(pos)}
                        aria-label={`Delete page ${origIdx + 1}`}
                        className="cursor-pointer rounded p-1 text-muted hover:bg-surface hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleProcess()}
            disabled={showStage}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {mode === "merge" ? (
              <>
                <Combine className="h-4 w-4" />
                Merge {loadedPdfs.length} PDFs
              </>
            ) : mode === "split" ? (
              <>
                <Scissors className="h-4 w-4" />
                Extract Pages
              </>
            ) : mode === "rotate" ? (
              <>
                <RotateCw className="h-4 w-4" />
                Rotate All {rotationAngle}°
              </>
            ) : (
              <>
                <ListOrdered className="h-4 w-4" />
                Save Organized PDF
              </>
            )}
          </button>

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
                  {output.meta.summary} · {formatBytes(output.blob.size)}
                </p>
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

          <CollapsibleSection title="File details & checksum">
            {loadedPdfs.map((item) => (
              <div key={item.id} className="space-y-2">
                <p className="truncate font-mono text-xs font-medium text-foreground">
                  {item.file.name}
                </p>
                {(item.title || item.author) && (
                  <p className="text-xs text-muted">
                    {item.title ? `Title: ${item.title}` : ""}
                    {item.title && item.author ? " · " : ""}
                    {item.author ? `Author: ${item.author}` : ""}
                  </p>
                )}
                <ChecksumPreview
                  label="Source SHA-256 checksum"
                  hash={item.sha256}
                />
              </div>
            ))}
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
