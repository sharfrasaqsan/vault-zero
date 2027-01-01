"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Loader2,
  QrCode,
  ScanLine,
  Trash2,
} from "lucide-react";
import { EphemeralBadge } from "@/components/EphemeralBadge";
import { FileDropzone } from "@/components/FileDropzone";
import { ChecksumPreview } from "@/components/ChecksumPreview";
import { PurgedBanner } from "@/components/PurgedBanner";
import { CollapsibleSection } from "@/components/CollapsibleSection";
import {
  ERROR_MESSAGES,
  MAX_FILE_SIZE_MB,
} from "@/lib/converters/constants";
import { validateImageFile } from "@/lib/converters/validation";
import { computeSha256, formatBytes } from "@/lib/converters/hash";
import {
  decodeQrFromImageInMemory,
  generateQrPngInMemory,
  type QrErrorCorrection,
} from "@/lib/converters/qrTools";
import { reportAnonymousEvent } from "@/lib/supabase/client";
import { useEphemeralOutput } from "@/hooks/useEphemeralOutput";

type QrMode = "generate" | "decode";

interface QrOutputMeta {
  width: number;
}

const SIZE_OPTIONS = [256, 512, 1024] as const;
const ECC_OPTIONS: Array<{ value: QrErrorCorrection; label: string }> = [
  { value: "L", label: "L (7%)" },
  { value: "M", label: "M (15%)" },
  { value: "Q", label: "Q (25%)" },
  { value: "H", label: "H (30%)" },
];

export default function QrToolsPage() {
  const [mode, setMode] = useState<QrMode>("generate");
  const [text, setText] = useState<string>("");
  const [size, setSize] = useState<number>(512);
  const [ecc, setEcc] = useState<QrErrorCorrection>("M");
  const [generating, setGenerating] = useState(false);

  const [decoding, setDecoding] = useState(false);
  const [decodedText, setDecodedText] = useState<string | null>(null);
  const [decodedDims, setDecodedDims] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [sourceHash, setSourceHash] = useState<string>("");
  const [sourceName, setSourceName] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    output,
    purgedFilename,
    setEphemeralOutput,
    clearOutput,
    downloadAndPurge,
    dismissPurged,
    setPurgedFilename,
  } = useEphemeralOutput<QrOutputMeta>();

  const switchMode = (nextMode: QrMode) => {
    if (nextMode === mode) return;
    clearOutput();
    setMode(nextMode);
    setError(null);
    setPurgedFilename(null);
    setDecodedText(null);
    setDecodedDims(null);
    setSourceHash("");
    setSourceName("");
    setCopied(false);
  };

  const clearGenerator = () => {
    clearOutput("");
    setText("");
    setError(null);
  };

  const clearDecoder = () => {
    clearOutput("");
    setDecodedText(null);
    setDecodedDims(null);
    setSourceHash("");
    setSourceName("");
    setError(null);
    setCopied(false);
  };

  const handleGenerate = async () => {
    setError(null);
    clearOutput();
    setPurgedFilename(null);

    const payload = text.trim();
    if (!payload) {
      setError("Enter a URL or text to encode as a QR code.");
      return;
    }

    setGenerating(true);
    try {
      const result = await generateQrPngInMemory({
        text: payload,
        size,
        margin: 2,
        errorCorrectionLevel: ecc,
        darkColor: "#0F172A",
        lightColor: "#FFFFFF",
      });

      const sha256 = await computeSha256(result.blob);
      setEphemeralOutput({
        blob: result.blob,
        filename: `vaultzero-qr-${result.width}px.png`,
        sha256,
        meta: { width: result.width },
      });

      void reportAnonymousEvent({ tool: "qr-tools", outputFormat: "png" });
    } catch {
      setError("Could not generate QR code for the provided text.");
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = () => {
    downloadAndPurge(() => {
      setText("");
      setError(null);
    });
  };

  const handleDecodeFiles = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;

    setError(null);
    setPurgedFilename(null);
    setDecodedText(null);
    setDecodedDims(null);
    setSourceHash("");
    setSourceName("");
    setCopied(false);

    const validation = await validateImageFile(file);
    if (!validation.valid) {
      setError(validation.error ?? ERROR_MESSAGES.magicBytesMismatch);
      return;
    }

    setDecoding(true);
    try {
      const [decoded, digest] = await Promise.all([
        decodeQrFromImageInMemory(file),
        computeSha256(file),
      ]);

      setSourceName(file.name);
      setSourceHash(digest);

      if (!decoded) {
        setError(
          "No readable QR code was found in this image. Try a sharper image."
        );
        return;
      }

      setDecodedText(decoded.data);
      setDecodedDims({ width: decoded.width, height: decoded.height });
      void reportAnonymousEvent({ tool: "qr-tools", outputFormat: "decode" });
    } catch {
      setError(ERROR_MESSAGES.decodeError);
    } finally {
      setDecoding(false);
    }
  }, [setPurgedFilename]);

  // Support Ctrl+V image paste in decode mode when no image is loaded yet
  useEffect(() => {
    if (mode !== "decode" || sourceHash) return;

    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;

      for (const item of Array.from(items)) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            void handleDecodeFiles([file]);
            return;
          }
        }
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [mode, sourceHash, handleDecodeFiles]);

  const handleCopyDecoded = async () => {
    if (!decodedText) return;
    try {
      await navigator.clipboard.writeText(decodedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          QR Code Generator &amp; Reader
        </h1>
        <p className="text-sm text-muted">
          Create or scan QR code images locally with zero uploads.
        </p>
      </div>

      <EphemeralBadge />

      <div className="inline-flex flex-wrap rounded-xl border border-border-subtle bg-surface p-1">
        <button
          type="button"
          onClick={() => switchMode("generate")}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
            mode === "generate"
              ? "bg-accent-soft text-accent"
              : "text-muted hover:text-foreground"
          }`}
        >
          <QrCode className="h-3.5 w-3.5" />
          Generate QR
        </button>
        <button
          type="button"
          onClick={() => switchMode("decode")}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-1.5 text-xs font-medium transition-colors ${
            mode === "decode"
              ? "bg-accent-soft text-accent"
              : "text-muted hover:text-foreground"
          }`}
        >
          <ScanLine className="h-3.5 w-3.5" />
          Read / Decode QR
        </button>
      </div>

      {purgedFilename !== null && (
        <PurgedBanner
          filename={purgedFilename || undefined}
          onDismiss={dismissPurged}
        />
      )}

      {mode === "generate" ? (
        <div className="space-y-5 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="qr-input"
                className="text-sm font-semibold text-foreground"
              >
                Link or text
              </label>
              <button
                type="button"
                onClick={clearGenerator}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border-subtle px-2.5 py-1 text-xs text-muted transition-colors hover:border-danger/50 hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
            <textarea
              id="qr-input"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="https://example.com or any text..."
              className="w-full rounded-xl border border-border-subtle bg-surface-elevated p-3.5 font-mono text-xs text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-danger/35 bg-danger-soft p-3 text-xs text-danger"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleGenerate()}
            disabled={generating}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-accent-fg transition-colors hover:bg-accent-hover disabled:opacity-60"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <QrCode className="h-4 w-4" />
                Generate QR
              </>
            )}
          </button>

          {output && (
            <div className="flex flex-col gap-4 rounded-xl border border-accent/35 bg-surface-elevated p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={output.url}
                  alt="Generated QR code preview"
                  className="h-24 w-24 rounded-lg border border-border-subtle bg-white p-1"
                />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">
                    Ready:{" "}
                    <span className="font-mono">{output.filename}</span>
                  </p>
                  <p className="font-mono text-xs text-muted">
                    {output.meta.width}×{output.meta.width}px PNG ·{" "}
                    {formatBytes(output.blob.size)}
                  </p>
                </div>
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

          <CollapsibleSection title="QR options & checksum">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted">PNG Resolution</p>
                <div className="grid grid-cols-3 gap-2">
                  {SIZE_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setSize(opt)}
                      className={`cursor-pointer rounded-lg border px-2 py-2 font-mono text-xs font-semibold transition-colors ${
                        size === opt
                          ? "border-accent bg-accent-soft text-accent"
                          : "border-border-subtle bg-surface text-muted hover:text-foreground"
                      }`}
                    >
                      {opt}px
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-muted">
                  Error Correction
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {ECC_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setEcc(opt.value)}
                      className={`cursor-pointer rounded-lg border px-1.5 py-2 text-[11px] font-semibold transition-colors ${
                        ecc === opt.value
                          ? "border-accent bg-accent-soft text-accent"
                          : "border-border-subtle bg-surface text-muted hover:text-foreground"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {output && (
              <ChecksumPreview
                label="Output SHA-256 checksum"
                hash={output.sha256}
              />
            )}
          </CollapsibleSection>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="space-y-2">
            <FileDropzone
              accept="image/png,image/jpeg,image/webp"
              title="Drop a QR code image here or click to select"
              subtitle={`PNG, JPEG, or WebP · Max ${MAX_FILE_SIZE_MB} MB`}
              error={error}
              onFilesSelected={handleDecodeFiles}
            />
            {!sourceHash && (
              <p className="text-center text-xs text-muted">
                Tip: You can also paste a QR image from your clipboard with{" "}
                <kbd className="rounded border border-border-subtle bg-surface px-1.5 py-0.5 font-mono text-[11px] text-foreground">
                  Ctrl+V
                </kbd>
                .
              </p>
            )}
          </div>

          {decoding && (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin text-accent" />
              Scanning QR code locally...
            </div>
          )}

          {sourceHash && (
            <div className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">
                    {sourceName}
                  </p>
                  {decodedDims && (
                    <p className="font-mono text-xs text-muted">
                      {decodedDims.width}×{decodedDims.height}px
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={clearDecoder}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-danger/50 hover:text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </button>
              </div>

              {decodedText !== null && (
                <div className="space-y-3 rounded-xl border border-accent/35 bg-surface-elevated p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-accent">
                      Decoded Payload
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyDecoded()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-accent/50 hover:text-accent"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-success" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy text
                        </>
                      )}
                    </button>
                  </div>
                  <p className="break-all font-mono text-xs leading-relaxed text-foreground">
                    {decodedText}
                  </p>
                </div>
              )}

              <CollapsibleSection title="QR options & checksum">
                <ChecksumPreview
                  label="Source image SHA-256 checksum"
                  hash={sourceHash}
                />
              </CollapsibleSection>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
