"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { zipSync } from "fflate";
import {
  AlertTriangle,
  Archive,
  Check,
  Crop,
  Download,
  FileImage,
  Link2,
  RefreshCw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { EphemeralBadge } from "@/components/EphemeralBadge";
import { FileDropzone } from "@/components/FileDropzone";
import { ChecksumPreview } from "@/components/ChecksumPreview";
import { PurgedBanner } from "@/components/PurgedBanner";
import { ProcessingStage } from "@/components/ProcessingStage";
import { CollapsibleSection } from "@/components/CollapsibleSection";
import { ImageCompareView } from "@/components/ImageCompareView";
import {
  ERROR_MESSAGES,
  IMAGE_FORMAT_OPTIONS,
  MAX_FILE_SIZE_MB,
  type SupportedImageMime,
} from "@/lib/converters/constants";
import { validateImageFile } from "@/lib/converters/validation";
import {
  computeSha256,
  formatBytes,
  replaceFileExtension,
} from "@/lib/converters/hash";
import {
  DEFAULT_MAX_DIMENSION,
  convertImageInMemory,
} from "@/lib/converters/imageConverter";
import { reportAnonymousEvent } from "@/lib/supabase/client";
import { useEphemeralOutput } from "@/hooks/useEphemeralOutput";

type ConvertMode = "single" | "batch";

interface ImageOutputMeta {
  isBatch: boolean;
  fileCount: number;
  originalWidth?: number;
  originalHeight?: number;
  width?: number;
  height?: number;
  downscaled: boolean;
  croppedToSquare: boolean;
  appliedQuality: number;
  appliedTargetKB: number | null;
  outputFormatLabel: string;
  targetMet: boolean;
  downscaledCount?: number;
}

interface ImagePreset {
  id: string;
  label: string;
  detail: string;
  targetMime: SupportedImageMime;
  quality: number;
  targetSizeKB: string;
  squareCrop: boolean;
}

interface RejectedBatchFile {
  filename: string;
  reason: string;
}

const IMAGE_PRESETS: ImagePreset[] = [
  {
    id: "portal-500kb",
    label: "Portal ≤ 500KB (JPG)",
    detail: "Auto-compress JPEG under 500 KB",
    targetMime: "image/jpeg",
    quality: 0.85,
    targetSizeKB: "500",
    squareCrop: false,
  },
  {
    id: "web-crisp",
    label: "Web Crisp (WebP 80%)",
    detail: "Balanced WebP at 80% quality",
    targetMime: "image/webp",
    quality: 0.8,
    targetSizeKB: "",
    squareCrop: false,
  },
  {
    id: "passport-id",
    label: "Passport / ID Square",
    detail: "1:1 center crop, JPEG ≤ 250 KB",
    targetMime: "image/jpeg",
    quality: 0.9,
    targetSizeKB: "250",
    squareCrop: true,
  },
];

function parseFormatParam(raw: string | null): SupportedImageMime | null {
  if (!raw) return null;
  const normalized = raw.toLowerCase();
  if (normalized === "jpg" || normalized === "jpeg") return "image/jpeg";
  if (normalized === "webp") return "image/webp";
  if (normalized === "png") return "image/png";
  return null;
}

function resolveInitialSettings(searchParams: URLSearchParams) {
  const presetParam = searchParams.get("preset");
  const matchedPreset = IMAGE_PRESETS.find((p) => p.id === presetParam);
  if (matchedPreset) {
    return {
      targetMime: matchedPreset.targetMime,
      quality: matchedPreset.quality,
      targetSizeKB: matchedPreset.targetSizeKB,
      squareCrop: matchedPreset.squareCrop,
      activePresetId: matchedPreset.id,
    };
  }

  const formatParam = parseFormatParam(searchParams.get("format"));
  const qualityParam = Number(searchParams.get("quality"));
  const maxKbParam = Number(searchParams.get("maxKb"));
  const squareParam = searchParams.get("square");

  return {
    targetMime: formatParam ?? ("image/webp" as SupportedImageMime),
    quality:
      Number.isFinite(qualityParam) && qualityParam >= 0.1 && qualityParam <= 1
        ? qualityParam
        : 0.85,
    targetSizeKB:
      Number.isFinite(maxKbParam) && maxKbParam > 0
        ? String(Math.round(maxKbParam))
        : "",
    squareCrop: squareParam === "1" || squareParam === "true",
    activePresetId: null as string | null,
  };
}

function ImageConvertContent() {
  const searchParams = useSearchParams();
  const [initialSettings] = useState(() =>
    resolveInitialSettings(searchParams)
  );

  const [mode, setMode] = useState<ConvertMode>("single");
  const [sourceFiles, setSourceFiles] = useState<File[]>([]);
  const [sourceMime, setSourceMime] = useState<string>("");
  const [sourceHash, setSourceHash] = useState<string>("");
  const [hashing, setHashing] = useState(false);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [targetMime, setTargetMime] = useState<SupportedImageMime>(
    initialSettings.targetMime
  );
  const [quality, setQuality] = useState<number>(initialSettings.quality);
  const [targetSizeKB, setTargetSizeKB] = useState<string>(
    initialSettings.targetSizeKB
  );
  const [squareCrop, setSquareCrop] = useState<boolean>(
    initialSettings.squareCrop
  );
  const [watermarkText, setWatermarkText] = useState<string>("");
  const [activePresetId, setActivePresetId] = useState<string | null>(
    initialSettings.activePresetId
  );
  const [presetLinkCopied, setPresetLinkCopied] = useState(false);

  const [showStage, setShowStage] = useState(false);
  const [conversionReady, setConversionReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rejectedFiles, setRejectedFiles] = useState<RejectedBatchFile[]>([]);

  const {
    output,
    purgedFilename,
    setEphemeralOutput,
    clearOutput,
    downloadAndPurge,
    dismissPurged,
    setPurgedFilename,
  } = useEphemeralOutput<ImageOutputMeta>();

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const clearMemory = () => {
    revokePreview();
    setSourceFiles([]);
    setSourceMime("");
    setSourceHash("");
    setTargetSizeKB("");
    setSquareCrop(false);
    setWatermarkText("");
    setActivePresetId(null);
    setShowStage(false);
    setConversionReady(false);
    setError(null);
    setRejectedFiles([]);
    clearOutput("");
  };

  const switchMode = (nextMode: ConvertMode) => {
    if (nextMode === mode) return;
    revokePreview();
    clearOutput();
    setMode(nextMode);
    setSourceFiles([]);
    setSourceMime("");
    setSourceHash("");
    setTargetSizeKB("");
    setSquareCrop(false);
    setWatermarkText("");
    setActivePresetId(null);
    setShowStage(false);
    setConversionReady(false);
    setError(null);
    setRejectedFiles([]);
    setPurgedFilename(null);
  };

  const applyPreset = (preset: ImagePreset) => {
    setActivePresetId(preset.id);
    setTargetMime(preset.targetMime);
    setQuality(preset.quality);
    setTargetSizeKB(preset.targetSizeKB);
    setSquareCrop(preset.squareCrop);
  };

  const selectedOption =
    IMAGE_FORMAT_OPTIONS.find((opt) => opt.mime === targetMime) ??
    IMAGE_FORMAT_OPTIONS[0];

  const handleCopyPresetLink = async () => {
    const params = new URLSearchParams();
    if (activePresetId) {
      params.set("preset", activePresetId);
    } else {
      params.set("format", selectedOption.ext);
      if (selectedOption.supportsLossyQuality) {
        params.set("quality", String(quality));
        if (targetSizeKB) params.set("maxKb", targetSizeKB);
      }
      if (squareCrop) params.set("square", "1");
    }

    const shareUrl = `${window.location.origin}/tools/image-convert?${params.toString()}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setPresetLinkCopied(true);
      window.setTimeout(() => setPresetLinkCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleFilesSelected = useCallback(async (files: File[]) => {
    clearOutput();
    setPurgedFilename(null);
    setShowStage(false);
    setConversionReady(false);
    setError(null);
    setRejectedFiles([]);

    if (mode === "single") {
      const file = files[0];
      if (!file) return;

      revokePreview();
      const validation = await validateImageFile(file);
      if (!validation.valid || !validation.detectedMime) {
        setSourceFiles([]);
        setSourceHash("");
        setError(validation.error ?? ERROR_MESSAGES.magicBytesMismatch);
        return;
      }

      const nextPreview = URL.createObjectURL(file);
      previewUrlRef.current = nextPreview;
      setPreviewUrl(nextPreview);

      setSourceFiles([file]);
      setSourceMime(validation.detectedMime);
      setHashing(true);
      try {
        const digest = await computeSha256(file);
        setSourceHash(digest);
      } catch {
        setSourceHash("Unavailable in this browser context");
      } finally {
        setHashing(false);
      }
      return;
    }

    const accepted: File[] = [];
    const rejected: RejectedBatchFile[] = [];

    for (const file of files) {
      const validation = await validateImageFile(file);
      if (!validation.valid) {
        rejected.push({
          filename: file.name,
          reason: validation.error ?? ERROR_MESSAGES.magicBytesMismatch,
        });
        continue;
      }
      accepted.push(file);
    }

    if (rejected.length > 0) setRejectedFiles(rejected);
    if (accepted.length > 0) setSourceFiles((prev) => [...prev, ...accepted]);
  }, [clearOutput, mode, revokePreview, setPurgedFilename]);

  // Support Ctrl+V image paste when no file is queued yet
  useEffect(() => {
    if (sourceFiles.length > 0) return;

    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;

      const pastedImages: File[] = [];
      for (const item of Array.from(items)) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            pastedImages.push(file);
          }
        }
      }

      if (pastedImages.length > 0) {
        event.preventDefault();
        void handleFilesSelected(pastedImages);
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [sourceFiles.length, handleFilesSelected]);

  const removeBatchFile = (index: number) => {
    clearOutput();
    setSourceFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleStageComplete = useCallback(() => {
    setShowStage(false);
  }, []);

  const handleConvert = async () => {
    if (sourceFiles.length === 0) return;

    clearOutput();
    setError(null);
    setConversionReady(false);
    setShowStage(true);

    try {
      const parsedTargetKB = Number(targetSizeKB);
      const normalizedTargetKB =
        Number.isFinite(parsedTargetKB) && parsedTargetKB > 0
          ? parsedTargetKB
          : null;

      if (mode === "single") {
        const sourceFile = sourceFiles[0];
        const result = await convertImageInMemory(sourceFile, {
          targetMime,
          quality,
          targetSizeKB: normalizedTargetKB,
          maxDimension: DEFAULT_MAX_DIMENSION,
          squareCrop,
          watermarkText,
        });

        const filename = replaceFileExtension(
          sourceFile.name,
          selectedOption.ext
        );
        const sha256 = await computeSha256(result.blob);

        setEphemeralOutput({
          blob: result.blob,
          filename,
          sha256,
          meta: {
            isBatch: false,
            fileCount: 1,
            originalWidth: result.originalWidth,
            originalHeight: result.originalHeight,
            width: result.width,
            height: result.height,
            downscaled: result.downscaled,
            croppedToSquare: result.croppedToSquare,
            appliedQuality: result.appliedQuality,
            appliedTargetKB: normalizedTargetKB,
            outputFormatLabel: selectedOption.label.toUpperCase(),
            targetMet: result.targetMet,
          },
        });
        setConversionReady(true);

        void reportAnonymousEvent({
          tool: "image-convert",
          outputFormat: selectedOption.ext,
        });
        return;
      }

      const zipEntries: Record<string, Uint8Array> = {};
      const usedNames = new Map<string, number>();
      let downscaledCount = 0;
      let allTargetsMet = true;

      for (const file of sourceFiles) {
        const result = await convertImageInMemory(file, {
          targetMime,
          quality,
          targetSizeKB: normalizedTargetKB,
          maxDimension: DEFAULT_MAX_DIMENSION,
          squareCrop,
          watermarkText,
        });

        if (result.downscaled) downscaledCount++;
        if (!result.targetMet) allTargetsMet = false;

        let outName = replaceFileExtension(file.name, selectedOption.ext);
        const count = usedNames.get(outName) ?? 0;
        usedNames.set(outName, count + 1);
        if (count > 0) {
          const dotIdx = outName.lastIndexOf(".");
          outName =
            dotIdx > 0
              ? `${outName.slice(0, dotIdx)}-${count + 1}${outName.slice(dotIdx)}`
              : `${outName}-${count + 1}`;
        }

        zipEntries[outName] = new Uint8Array(await result.blob.arrayBuffer());
      }

      const zipped = zipSync(zipEntries, { level: 0 });
      const zipBuffer = zipped.buffer.slice(
        zipped.byteOffset,
        zipped.byteOffset + zipped.byteLength
      ) as ArrayBuffer;
      const zipBlob = new Blob([zipBuffer], { type: "application/zip" });
      const sha256 = await computeSha256(zipBlob);

      setEphemeralOutput({
        blob: zipBlob,
        filename: `vaultzero-images-${selectedOption.ext}.zip`,
        sha256,
        meta: {
          isBatch: true,
          fileCount: sourceFiles.length,
          downscaled: downscaledCount > 0,
          downscaledCount,
          croppedToSquare: squareCrop,
          appliedQuality: quality,
          appliedTargetKB: normalizedTargetKB,
          outputFormatLabel: selectedOption.label.toUpperCase(),
          targetMet: allTargetsMet,
        },
      });
      setConversionReady(true);

      void reportAnonymousEvent({
        tool: "image-convert",
        outputFormat: `zip:${selectedOption.ext}`,
      });
    } catch {
      setShowStage(false);
      setConversionReady(false);
      setPurgedFilename(null);
      setError(ERROR_MESSAGES.decodeError);
    }
  };

  const handleDownload = () => {
    downloadAndPurge(() => {
      revokePreview();
      setSourceFiles([]);
      setSourceMime("");
      setSourceHash("");
      setShowStage(false);
      setConversionReady(false);
      setError(null);
      setRejectedFiles([]);
    });
  };

  const singleFile = mode === "single" ? sourceFiles[0] : null;
  const savingsBytes =
    singleFile && output && !output.meta.isBatch
      ? singleFile.size - output.blob.size
      : 0;
  const savingsPct =
    singleFile && output && !output.meta.isBatch
      ? Math.round((savingsBytes / singleFile.size) * 100)
      : 0;
  const savingsText =
    savingsPct > 0
      ? `${savingsPct}% smaller · Saved ${formatBytes(savingsBytes)}`
      : savingsPct < 0
        ? `${Math.abs(savingsPct)}% larger`
        : "Same size";

  const FORMAT_HINTS: Record<SupportedImageMime, string> = {
    "image/webp": "Smallest size",
    "image/jpeg": "Best for forms",
    "image/png": "Crisp & clear",
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Image Converter
        </h1>
        <p className="text-sm text-muted">
          Drop an image, pick a format, and convert locally in seconds.
        </p>
      </div>

      <EphemeralBadge />

      {/* Single / Batch Toggle */}
      <div className="inline-flex rounded-xl border border-border-subtle bg-surface p-1">
        <button
          type="button"
          onClick={() => switchMode("single")}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
            mode === "single"
              ? "bg-accent-soft text-accent"
              : "text-muted hover:text-foreground"
          }`}
        >
          <FileImage className="h-3.5 w-3.5" />
          Single File
        </button>
        <button
          type="button"
          onClick={() => switchMode("batch")}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
            mode === "batch"
              ? "bg-accent-soft text-accent"
              : "text-muted hover:text-foreground"
          }`}
        >
          <Archive className="h-3.5 w-3.5" />
          Batch → ZIP
        </button>
      </div>

      {purgedFilename !== null && !error && (
        <PurgedBanner
          filename={purgedFilename || undefined}
          onDismiss={dismissPurged}
        />
      )}

      {sourceFiles.length === 0 ? (
        <div className="space-y-2">
          <FileDropzone
            accept="image/png,image/jpeg,image/webp"
            multiple={mode === "batch"}
            title={
              mode === "batch"
                ? "Drop multiple images to convert into a ZIP"
                : "Drop an image here or click to select"
            }
            subtitle={`PNG, JPEG, or WebP · Max ${MAX_FILE_SIZE_MB} MB per file`}
            error={error}
            onFilesSelected={handleFilesSelected}
          />
          <p className="text-center text-xs text-muted">
            Tip: You can also paste an image from your clipboard with{" "}
            <kbd className="rounded border border-border-subtle bg-surface px-1.5 py-0.5 font-mono text-[11px] text-foreground">
              Ctrl+V
            </kbd>
            .
          </p>
        </div>
      ) : (
        <div className="space-y-5 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6">
          {/* Source Summary */}
          <div className="flex items-center justify-between gap-3 border-b border-border-subtle pb-4">
            <div className="flex min-w-0 items-center gap-3">
              {mode === "single" && previewUrl && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={previewUrl}
                  alt={singleFile?.name ?? "Selected image"}
                  className="h-12 w-12 shrink-0 rounded-lg border border-border-subtle object-cover"
                />
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">
                  {mode === "single" && singleFile
                    ? singleFile.name
                    : `${sourceFiles.length} image${sourceFiles.length === 1 ? "" : "s"} queued`}
                </p>
                <p className="font-mono text-xs text-muted">
                  {mode === "single" && singleFile
                    ? `${sourceMime.replace("image/", "").toUpperCase()} · ${formatBytes(singleFile.size)}`
                    : formatBytes(
                        sourceFiles.reduce((sum, f) => sum + f.size, 0)
                      )}
                </p>
              </div>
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

          {/* Batch Queue */}
          {mode === "batch" && (
            <div className="space-y-3">
              <ul className="max-h-40 space-y-1.5 overflow-auto pr-1">
                {sourceFiles.map((file, idx) => (
                  <li
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface-elevated px-3 py-2 text-xs"
                  >
                    <span className="truncate font-medium text-foreground">
                      {file.name}
                    </span>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-mono text-muted">
                        {formatBytes(file.size)}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeBatchFile(idx)}
                        aria-label={`Remove ${file.name}`}
                        className="cursor-pointer rounded p-1 text-muted hover:bg-surface hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <FileDropzone
                accept="image/png,image/jpeg,image/webp"
                multiple
                title="Add more images"
                subtitle="Valid images append to the queue above"
                error={error}
                onFilesSelected={handleFilesSelected}
              />
            </div>
          )}

          {rejectedFiles.length > 0 && (
            <div
              role="alert"
              className="space-y-2 rounded-xl border border-danger/35 bg-danger-soft p-3.5"
            >
              <p className="flex items-center gap-2 text-xs font-semibold text-danger">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {rejectedFiles.length} file
                {rejectedFiles.length === 1 ? "" : "s"} rejected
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

          {/* Primary Simple Controls: Friendly Format Cards + Convert */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-muted">
                Choose new format
              </span>
              <div className="grid grid-cols-3 gap-2">
                {IMAGE_FORMAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.mime}
                    type="button"
                    onClick={() => {
                      setActivePresetId(null);
                      setTargetMime(opt.mime);
                    }}
                    className={`cursor-pointer rounded-xl border px-3.5 py-2 text-left transition-colors ${
                      targetMime === opt.mime
                        ? "border-accent bg-accent-soft"
                        : "border-border-subtle bg-surface-elevated hover:border-accent/40"
                    }`}
                  >
                    <p
                      className={`text-xs font-bold ${
                        targetMime === opt.mime
                          ? "text-accent"
                          : "text-foreground"
                      }`}
                    >
                      {opt.label}
                    </p>
                    <p className="text-[10px] text-muted">
                      {FORMAT_HINTS[opt.mime]}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleConvert()}
              disabled={showStage}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-fg shadow-sm transition-colors hover:bg-accent-hover disabled:opacity-60"
            >
              {mode === "batch" ? (
                <>
                  <Archive className="h-4 w-4" />
                  Convert to ZIP
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" />
                  Convert Now
                </>
              )}
            </button>
          </div>

          {error && mode === "single" && (
            <div
              role="alert"
              className="rounded-xl border border-danger/35 bg-danger-soft p-3 text-sm"
            >
              <p className="font-medium text-danger">{error}</p>
            </div>
          )}

          {/* Staged Live Preview during Conversion */}
          {showStage && (
            <ProcessingStage
              ready={conversionReady}
              previewUrl={mode === "single" ? previewUrl : null}
              previewAlt={singleFile?.name ?? "Image preview"}
              onComplete={handleStageComplete}
            />
          )}

          {/* Result Card + Prominent Before/After Comparison */}
          {!showStage && output && (
            <div className="space-y-4">
              <div className="flex flex-col justify-between gap-4 rounded-xl border-2 border-accent/50 bg-accent-soft p-4 sm:flex-row sm:items-center sm:p-5">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-foreground">
                    Your file is ready!{" "}
                    <span className="font-mono text-xs font-medium text-muted">
                      ({output.filename})
                    </span>
                  </p>
                  {output.meta.isBatch ? (
                    <p className="font-mono text-xs text-muted">
                      {output.meta.fileCount} images ·{" "}
                      {formatBytes(output.blob.size)}
                    </p>
                  ) : (
                    <p className="text-xs text-muted">
                      {singleFile ? `${formatBytes(singleFile.size)} → ` : ""}
                      <strong className="font-semibold text-foreground">
                        {formatBytes(output.blob.size)}
                      </strong>{" "}
                      · {output.meta.width}×{output.meta.height}px
                    </p>
                  )}
                  {output.meta.downscaled && (
                    <p className="text-xs text-warning">
                      Resized smoothly to fit within {DEFAULT_MAX_DIMENSION}px.
                    </p>
                  )}
                  {output.meta.appliedTargetKB !== null &&
                    !output.meta.targetMet && (
                      <p className="text-xs text-warning">
                        Could not fit ≤ {output.meta.appliedTargetKB} KB at
                        minimum quality without resizing.
                      </p>
                    )}
                </div>

                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-accent-fg shadow-sm transition-colors hover:bg-accent-hover"
                >
                  <Download className="h-4 w-4" />
                  Download &amp; Clear
                </button>
              </div>

              {mode === "single" &&
                previewUrl &&
                singleFile &&
                !output.meta.isBatch && (
                  <ImageCompareView
                    beforeUrl={previewUrl}
                    afterUrl={output.url}
                    beforeLabel={`${sourceMime.replace("image/", "").toUpperCase()} · ${formatBytes(singleFile.size)}`}
                    afterLabel={`${output.meta.outputFormatLabel} · ${formatBytes(output.blob.size)}`}
                    savingsText={savingsText}
                  />
                )}
            </div>
          )}

          {/* Collapsed Advanced Options & SHA-256 Verification */}
          <CollapsibleSection title="Advanced options & verification">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
                  <Sparkles className="h-3.5 w-3.5 text-accent" />
                  Presets
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyPresetLink()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-xs font-medium text-muted transition-colors hover:border-accent/50 hover:text-accent"
                >
                  {presetLinkCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-success" />
                      Preset link copied
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3.5 w-3.5" />
                      Copy preset link
                    </>
                  )}
                </button>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                {IMAGE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={`cursor-pointer rounded-xl border px-3 py-2 text-left transition-colors ${
                      activePresetId === preset.id
                        ? "border-accent bg-accent-soft"
                        : "border-border-subtle bg-surface hover:border-accent/40"
                    }`}
                  >
                    <p
                      className={`text-xs font-semibold ${
                        activePresetId === preset.id
                          ? "text-accent"
                          : "text-foreground"
                      }`}
                    >
                      {preset.label}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {preset.detail}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="quality-range" className="font-medium text-muted">
                    Quality
                  </label>
                  <span className="font-mono text-foreground">
                    {selectedOption.supportsLossyQuality
                      ? `${Math.round(quality * 100)}%`
                      : "Lossless"}
                  </span>
                </div>
                <input
                  id="quality-range"
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={quality}
                  disabled={!selectedOption.supportsLossyQuality}
                  onChange={(e) => {
                    setActivePresetId(null);
                    setQuality(Number(e.target.value));
                  }}
                  className="w-full accent-accent disabled:opacity-40"
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="target-kb"
                  className="block text-xs font-medium text-muted"
                >
                  Target max size (KB)
                </label>
                <input
                  id="target-kb"
                  type="number"
                  min={10}
                  step={10}
                  placeholder="Optional, e.g. 500"
                  value={targetSizeKB}
                  disabled={!selectedOption.supportsLossyQuality}
                  onChange={(e) => {
                    setActivePresetId(null);
                    setTargetSizeKB(e.target.value);
                  }}
                  className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none disabled:opacity-40"
                />
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-muted">
                  Square crop
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActivePresetId(null);
                    setSquareCrop((prev) => !prev);
                  }}
                  className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    squareCrop
                      ? "border-accent bg-accent-soft text-accent"
                      : "border-border-subtle bg-surface text-muted hover:text-foreground"
                  }`}
                >
                  <Crop className="h-3.5 w-3.5" />
                  {squareCrop ? "1:1 Crop: ON" : "1:1 Crop: OFF"}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="watermark-text"
                className="block text-xs font-medium text-muted"
              >
                Text stamp / watermark (optional)
              </label>
              <input
                id="watermark-text"
                type="text"
                maxLength={48}
                placeholder="e.g. DRAFT, COPY, SAMPLE"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                className="w-full max-w-xs rounded-lg border border-border-subtle bg-surface px-3 py-2 text-xs text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none"
              />
            </div>

            {mode === "single" && sourceHash && (
              <ChecksumPreview
                label="Source SHA-256 checksum"
                hash={sourceHash}
                loading={hashing}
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

export default function ImageConvertPage() {
  return (
    <Suspense
      fallback={
        <div className="py-10 text-sm text-muted">
          Loading image converter...
        </div>
      }
    >
      <ImageConvertContent />
    </Suspense>
  );
}
