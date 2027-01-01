"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Braces,
  Clock,
  FileOutput,
  FilePlus2,
  FileText,
  Image as ImageIcon,
  QrCode,
  Search,
  X,
} from "lucide-react";
import {
  TOOLS_REGISTRY,
  TOOL_CATEGORIES,
  type ToolCategory,
  type ToolItem,
} from "@/lib/toolsRegistry";

type FilterValue = "All" | ToolCategory;

const FILTERS: FilterValue[] = ["All", ...TOOL_CATEGORIES];
const RECENT_STORAGE_KEY = "vault-zero-recent-tools";
const MAX_RECENT_TOOLS = 3;

function ToolIcon({ iconKey }: { iconKey: ToolItem["iconKey"] }) {
  switch (iconKey) {
    case "image-convert":
      return <ImageIcon className="h-4.5 w-4.5" />;
    case "images-to-pdf":
      return <FilePlus2 className="h-4.5 w-4.5" />;
    case "pdf-to-images":
      return <FileOutput className="h-4.5 w-4.5" />;
    case "pdf-tools":
      return <FileText className="h-4.5 w-4.5" />;
    case "text-json":
      return <Braces className="h-4.5 w-4.5" />;
    case "qr-tools":
      return <QrCode className="h-4.5 w-4.5" />;
  }
}

function readRecentHrefs(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const validHrefs = new Set(TOOLS_REGISTRY.map((t) => t.href));
    return parsed
      .filter((item): item is string => typeof item === "string" && validHrefs.has(item))
      .slice(0, MAX_RECENT_TOOLS);
  } catch {
    return [];
  }
}

function recordRecentHref(href: string) {
  try {
    const next = [href, ...readRecentHrefs().filter((h) => h !== href)].slice(
      0,
      MAX_RECENT_TOOLS
    );
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage may be disabled in private browsing contexts
  }
}

export function ToolDirectory() {
  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterValue>("All");
  const [recentHrefs, setRecentHrefs] = useState<string[]>([]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setRecentHrefs(readRecentHrefs());
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const recentTools = useMemo(
    () =>
      recentHrefs
        .map((href) => TOOLS_REGISTRY.find((t) => t.href === href))
        .filter((tool): tool is ToolItem => Boolean(tool)),
    [recentHrefs]
  );

  const filteredTools = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return TOOLS_REGISTRY.filter((tool) => {
      const matchesCategory =
        activeFilter === "All" || tool.category === activeFilter;
      if (!matchesCategory) return false;

      if (!normalized) return true;

      return (
        tool.name.toLowerCase().includes(normalized) ||
        tool.subtitle.toLowerCase().includes(normalized) ||
        tool.category.toLowerCase().includes(normalized) ||
        tool.keywords.some((kw) => kw.includes(normalized))
      );
    });
  }, [query, activeFilter]);

  return (
    <section className="space-y-4" aria-label="Converter tools">
      {/* Recent Tools Strip (stores tool hrefs only in localStorage) */}
      {recentTools.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 font-medium text-muted">
            <Clock className="h-3.5 w-3.5 text-accent" />
            Recent:
          </span>
          {recentTools.map((tool) => (
            <Link
              key={tool.href}
              href={tool.href}
              onClick={() => recordRecentHref(tool.href)}
              className="rounded-lg border border-border-subtle bg-surface px-2.5 py-1 font-medium text-foreground transition-colors hover:border-accent/60 hover:text-accent"
            >
              {tool.name}
            </Link>
          ))}
        </div>
      )}

      {/* Search + Category Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools... (e.g. pdf, jpg, qr, json)"
            aria-label="Search tools"
            className="w-full rounded-xl border border-border-subtle bg-surface py-2 pr-9 pl-9 text-sm text-foreground placeholder:text-muted/75 focus:border-accent focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded p-0.5 text-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter by category"
        >
          {FILTERS.map((filter) => {
            const active = activeFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                onClick={() => setActiveFilter(filter)}
                className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-accent/60 bg-accent-soft text-accent"
                    : "border-border-subtle bg-surface text-muted hover:border-accent/40 hover:text-foreground"
                }`}
              >
                {filter}
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact 3-Column Grid */}
      {filteredTools.length === 0 ? (
        <div className="rounded-xl border border-border-subtle bg-surface px-4 py-8 text-center text-sm text-muted">
          No tools matched{" "}
          <span className="font-mono text-foreground">&ldquo;{query}&rdquo;</span>
          .{" "}
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setActiveFilter("All");
            }}
            className="cursor-pointer font-medium text-accent hover:underline"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTools.map((tool) => (
            <Link
              key={tool.href}
              href={tool.href}
              onClick={() => recordRecentHref(tool.href)}
              className="group flex items-center gap-3.5 rounded-xl border border-border-subtle bg-surface p-4 transition-colors hover:border-accent/70 hover:bg-surface-elevated focus:outline-none focus:ring-2 focus:ring-accent/40"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-accent/20 bg-accent-soft text-accent transition-colors group-hover:border-accent/50">
                <ToolIcon iconKey={tool.iconKey} />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-foreground transition-colors group-hover:text-accent">
                  {tool.name}
                </h2>
                <p className="truncate text-xs text-muted">{tool.subtitle}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
