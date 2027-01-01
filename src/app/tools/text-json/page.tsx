"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Braces,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  Table2,
  Trash2,
} from "lucide-react";
import { EphemeralBadge } from "@/components/EphemeralBadge";
import { ChecksumPreview } from "@/components/ChecksumPreview";
import { PurgedBanner } from "@/components/PurgedBanner";
import { CollapsibleSection } from "@/components/CollapsibleSection";
import { computeSha256, formatBytes } from "@/lib/converters/hash";
import {
  computeTextMetrics,
  csvToJson,
  formatAndValidateJson,
  jsonToCsv,
  jsonToMarkdownTable,
  markdownTableToJson,
} from "@/lib/converters/textJsonTools";
import { useEphemeralOutput } from "@/hooks/useEphemeralOutput";
import { reportAnonymousEvent } from "@/lib/supabase/client";

type TextAction =
  | "format-json"
  | "json-to-csv"
  | "json-to-md"
  | "csv-to-json"
  | "md-to-json";

interface TextOutputMeta {
  text: string;
  ext: "json" | "csv" | "md";
}

const SAMPLE_JSON = `[
  { "name": "Elena", "city": "Zürich", "note": "Café" },
  { "name": "Kenji", "city": "Tokyo", "note": "こんにちは" }
]`;

export default function TextJsonPage() {
  const [input, setInput] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const {
    output,
    purgedFilename,
    setEphemeralOutput,
    clearOutput,
    downloadAndPurge,
    dismissPurged,
    setPurgedFilename,
  } = useEphemeralOutput<TextOutputMeta>();

  const metrics = useMemo(() => computeTextMetrics(input), [input]);

  const runAction = async (action: TextAction) => {
    setError(null);
    setPurgedFilename(null);
    setCopied(false);

    if (!input.trim()) {
      setError("Paste JSON, CSV, or Markdown table content first.");
      return;
    }

    try {
      let result = "";
      let ext: "json" | "csv" | "md" = "json";

      switch (action) {
        case "format-json":
          result = formatAndValidateJson(input);
          ext = "json";
          break;
        case "json-to-csv":
          result = jsonToCsv(input);
          ext = "csv";
          break;
        case "json-to-md":
          result = jsonToMarkdownTable(input);
          ext = "md";
          break;
        case "csv-to-json":
          result = csvToJson(input);
          ext = "json";
          break;
        case "md-to-json":
          result = markdownTableToJson(input);
          ext = "json";
          break;
      }

      const mime =
        ext === "json"
          ? "application/json;charset=utf-8"
          : ext === "csv"
            ? "text/csv;charset=utf-8"
            : "text/markdown;charset=utf-8";

      const blob = new Blob([result], { type: mime });
      const digest = await computeSha256(blob);

      setEphemeralOutput({
        blob,
        filename: `vaultzero-output.${ext}`,
        sha256: digest,
        meta: { text: result, ext },
      });

      void reportAnonymousEvent({ tool: "text-json", outputFormat: ext });
    } catch (err) {
      clearOutput();
      setError(
        err instanceof Error
          ? err.message
          : "Could not parse the provided input."
      );
    }
  };

  const handleClearAll = () => {
    setInput("");
    setError(null);
    setCopied(false);
    clearOutput("");
  };

  const handleCopyOutput = async () => {
    if (!output?.meta.text) return;
    try {
      await navigator.clipboard.writeText(output.meta.text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  const handleDownloadAndPurge = () => {
    downloadAndPurge(() => {
      setInput("");
      setError(null);
      setCopied(false);
    });
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          JSON &amp; Text Tools
        </h1>
        <p className="text-sm text-muted">
          Format JSON or convert between CSV and Markdown tables locally.
        </p>
      </div>

      <EphemeralBadge />

      {purgedFilename !== null && (
        <PurgedBanner
          filename={purgedFilename || undefined}
          onDismiss={dismissPurged}
        />
      )}

      <div className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="text-json-input"
            className="text-sm font-semibold text-foreground"
          >
            Paste your data
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setInput(SAMPLE_JSON);
                setError(null);
              }}
              className="cursor-pointer rounded-lg border border-border-subtle px-2.5 py-1 text-xs text-muted transition-colors hover:border-accent/50 hover:text-accent"
            >
              Load sample JSON
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border-subtle px-2.5 py-1 text-xs text-muted transition-colors hover:border-danger/50 hover:text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear
            </button>
          </div>
        </div>

        <textarea
          id="text-json-input"
          rows={7}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            if (error) setError(null);
          }}
          onPaste={(e) => {
            const pastedText = e.clipboardData.getData("text");
            const hasImage = Array.from(e.clipboardData.items).some(
              (item) => item.kind === "file" && item.type.startsWith("image/")
            );
            if (hasImage && !pastedText.trim()) {
              e.preventDefault();
              setError(
                "Clipboard contains an image — paste JSON, CSV, Markdown, or text instead."
              );
              return;
            }
            if (!pastedText.trim()) {
              setError("Clipboard is empty — copy some text and try again.");
              return;
            }
            setError(null);
          }}
          placeholder="Paste JSON, CSV rows, Markdown table, or plain text..."
          className="w-full rounded-xl border border-border-subtle bg-surface-elevated p-3.5 font-mono text-xs leading-relaxed text-foreground placeholder:text-muted/60 focus:border-accent focus:outline-none"
        />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void runAction("format-json")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
          >
            <Braces className="h-3.5 w-3.5" />
            Format JSON
          </button>
          <button
            type="button"
            onClick={() => void runAction("json-to-csv")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated px-4 py-2 text-xs font-medium text-foreground transition-colors hover:border-accent/50 hover:text-accent"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            JSON → CSV
          </button>
          <button
            type="button"
            onClick={() => void runAction("json-to-md")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated px-4 py-2 text-xs font-medium text-foreground transition-colors hover:border-accent/50 hover:text-accent"
          >
            <Table2 className="h-3.5 w-3.5" />
            JSON → Markdown
          </button>
          <button
            type="button"
            onClick={() => void runAction("csv-to-json")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated px-4 py-2 text-xs font-medium text-foreground transition-colors hover:border-accent/50 hover:text-accent"
          >
            CSV → JSON
          </button>
          <button
            type="button"
            onClick={() => void runAction("md-to-json")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated px-4 py-2 text-xs font-medium text-foreground transition-colors hover:border-accent/50 hover:text-accent"
          >
            Markdown → JSON
          </button>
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

        {output && (
          <div className="space-y-3 rounded-xl border border-accent/35 bg-surface-elevated p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground">
                Output (
                <span className="font-mono uppercase">{output.meta.ext}</span>)
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyOutput()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-accent/50 hover:text-accent"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-success" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadAndPurge}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-3.5 py-1.5 text-xs font-semibold text-accent-fg transition-colors hover:bg-accent-hover"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download &amp; Purge
                </button>
              </div>
            </div>

            <pre className="max-h-80 overflow-auto rounded-lg border border-border-subtle bg-surface p-3.5 font-mono text-xs leading-relaxed text-foreground">
              {output.meta.text}
            </pre>
          </div>
        )}

        <CollapsibleSection title="Metrics & checksum">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: "Graphemes", value: metrics.graphemes },
              { label: "UTF-16 Units", value: metrics.characters },
              { label: "Words", value: metrics.words },
              { label: "Lines", value: metrics.lines },
              { label: "UTF-8 Bytes", value: formatBytes(metrics.utf8Bytes) },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-lg border border-border-subtle bg-surface p-3"
              >
                <p className="text-[11px] font-medium text-muted">
                  {stat.label}
                </p>
                <p className="mt-0.5 font-mono text-base font-semibold text-foreground">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          {output && (
            <ChecksumPreview
              label="Output SHA-256 checksum"
              hash={output.sha256}
            />
          )}
        </CollapsibleSection>
      </div>
    </div>
  );
}
