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

const SAMPLE_JSON = `[
  { "name": "Elena", "city": "Zürich", "note": "Café" },
  { "name": "Kenji", "city": "Tokyo", "note": "こんにちは" }
]`;

export default function TextJsonPage() {
  const [input, setInput] = useState<string>("");
  const [outputText, setOutputText] = useState<string>("");
  const [outputExt, setOutputExt] = useState<"json" | "csv" | "md">("json");
  const [outputHash, setOutputHash] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const {
    purgedFilename,
    setPurgedFilename,
    dismissPurged,
    clearOutput,
  } = useEphemeralOutput();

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

      setOutputText(result);
      setOutputExt(ext);
      const blob = new Blob([result], { type: "text/plain;charset=utf-8" });
      const digest = await computeSha256(blob);
      setOutputHash(digest);
      void reportAnonymousEvent({ tool: "text-json", outputFormat: ext });
    } catch (err) {
      setOutputText("");
      setOutputHash("");
      setError(
        err instanceof Error ? err.message : "Could not parse the provided input."
      );
    }
  };

  const handleClearAll = () => {
    setInput("");
    setOutputText("");
    setOutputHash("");
    setError(null);
    clearOutput("");
  };

  const handleCopyOutput = async () => {
    if (!outputText) return;
    try {
      await navigator.clipboard.writeText(outputText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handleDownloadAndPurge = () => {
    if (!outputText) return;
    const filename = `vaultzero-output.${outputExt}`;
    const mime =
      outputExt === "json"
        ? "application/json;charset=utf-8"
        : outputExt === "csv"
          ? "text/csv;charset=utf-8"
          : "text/markdown;charset=utf-8";

    const blob = new Blob([outputText], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
      setInput("");
      setOutputText("");
      setOutputHash("");
      setError(null);
      setPurgedFilename(filename);
    }, 300);
  };

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          JSON ↔ CSV / Markdown &amp; Byte Counter
        </h1>
        <p className="text-sm text-muted">
          Format and validate JSON, convert between CSV and Markdown tables, and
          count Unicode-safe grapheme clusters and UTF-8 bytes strictly in
          browser memory.
        </p>
      </div>

      <EphemeralBadge />

      {purgedFilename !== null && (
        <PurgedBanner
          filename={purgedFilename || undefined}
          onDismiss={dismissPurged}
        />
      )}

      {/* Live Unicode-safe Metrics */}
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
            className="rounded-xl border border-border-subtle bg-surface p-3.5"
          >
            <p className="text-[11px] font-medium text-muted">{stat.label}</p>
            <p className="mt-1 font-mono text-lg font-semibold text-foreground">
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Input Area */}
      <div className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="text-json-input"
            className="text-sm font-semibold text-foreground"
          >
            Input (JSON, CSV, Markdown table, or plain text)
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setInput(SAMPLE_JSON);
                setError(null);
              }}
              className="cursor-pointer rounded-lg border border-border-subtle px-2.5 py-1 text-xs text-muted transition-colors hover:border-gold/50 hover:text-gold"
            >
              Load sample JSON
            </button>
            <button
              type="button"
              onClick={handleClearAll}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-border-subtle px-2.5 py-1 text-xs text-muted transition-colors hover:border-danger/50 hover:text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear &amp; Purge
            </button>
          </div>
        </div>

        <textarea
          id="text-json-input"
          rows={8}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Paste JSON array/object, CSV rows, Markdown table, or plain Unicode text..."
          className="w-full rounded-xl border border-border-subtle bg-surface-elevated p-3.5 font-mono text-xs leading-relaxed text-foreground placeholder:text-muted/60 focus:border-gold focus:outline-none"
        />

        {/* Actions */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void runAction("format-json")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gold px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-gold-bright"
          >
            <Braces className="h-3.5 w-3.5" />
            Validate &amp; Format JSON
          </button>
          <button
            type="button"
            onClick={() => void runAction("json-to-csv")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated px-4 py-2 text-xs font-medium text-foreground transition-colors hover:border-gold/50 hover:text-gold"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            JSON → CSV
          </button>
          <button
            type="button"
            onClick={() => void runAction("json-to-md")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated px-4 py-2 text-xs font-medium text-foreground transition-colors hover:border-gold/50 hover:text-gold"
          >
            <Table2 className="h-3.5 w-3.5" />
            JSON → Markdown
          </button>
          <button
            type="button"
            onClick={() => void runAction("csv-to-json")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated px-4 py-2 text-xs font-medium text-foreground transition-colors hover:border-gold/50 hover:text-gold"
          >
            CSV → JSON
          </button>
          <button
            type="button"
            onClick={() => void runAction("md-to-json")}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated px-4 py-2 text-xs font-medium text-foreground transition-colors hover:border-gold/50 hover:text-gold"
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
      </div>

      {/* Output Area */}
      {outputText && (
        <div className="space-y-4 rounded-2xl border border-gold/35 bg-surface p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-semibold text-foreground">
              Output (<span className="font-mono uppercase">{outputExt}</span>)
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyOutput}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:border-gold/50 hover:text-gold"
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
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-gold px-3.5 py-1.5 text-xs font-semibold text-zinc-950 transition-colors hover:bg-gold-bright"
              >
                <Download className="h-3.5 w-3.5" />
                Download &amp; Purge
              </button>
            </div>
          </div>

          <pre className="max-h-96 overflow-auto rounded-xl border border-border-subtle bg-surface-elevated p-4 font-mono text-xs leading-relaxed text-foreground">
            {outputText}
          </pre>

          {outputHash && (
            <ChecksumPreview
              label="Output SHA-256 checksum"
              hash={outputHash}
            />
          )}
        </div>
      )}
    </div>
  );
}
