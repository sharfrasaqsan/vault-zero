"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Braces,
  ChevronDown,
  FileOutput,
  FilePlus2,
  FileText,
  Image as ImageIcon,
  Menu,
  Moon,
  QrCode,
  ShieldCheck,
  Sun,
  X,
} from "lucide-react";
import { useTheme } from "./ThemeProvider";
import {
  TOOLS_REGISTRY,
  TOOL_CATEGORIES,
  type ToolItem,
} from "@/lib/toolsRegistry";

function MenuToolIcon({ iconKey }: { iconKey: ToolItem["iconKey"] }) {
  switch (iconKey) {
    case "image-convert":
      return <ImageIcon className="h-4 w-4" />;
    case "images-to-pdf":
      return <FilePlus2 className="h-4 w-4" />;
    case "pdf-to-images":
      return <FileOutput className="h-4 w-4" />;
    case "pdf-tools":
      return <FileText className="h-4 w-4" />;
    case "text-json":
      return <Braces className="h-4 w-4" />;
    case "qr-tools":
      return <QrCode className="h-4 w-4" />;
  }
}

export function Header() {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const isToolActive = pathname.startsWith("/tools/");

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-2 focus:outline-none"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-accent/40 bg-accent-soft text-accent transition-colors group-hover:border-accent">
            <ShieldCheck className="h-4.5 w-4.5" strokeWidth={2} />
          </span>
          <span className="text-base font-semibold tracking-tight text-foreground">
            Vault<span className="text-accent">Zero</span>
          </span>
        </Link>

        <nav
          className="flex shrink-0 items-center gap-1.5"
          aria-label="Primary"
        >
          <Link
            href="/"
            className={`hidden rounded-lg px-3 py-1.5 text-sm font-medium transition-colors sm:inline-flex ${
              pathname === "/"
                ? "bg-accent-soft text-accent"
                : "text-muted hover:bg-surface-elevated hover:text-foreground"
            }`}
          >
            Hub
          </Link>

          {/* Tools Dropdown (Desktop & Mobile) */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              aria-label="Open tools menu"
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors ${
                menuOpen || isToolActive
                  ? "border-accent/50 bg-accent-soft text-accent"
                  : "border-border-subtle bg-surface text-foreground hover:border-accent/40"
              }`}
            >
              <span className="hidden sm:inline">Tools</span>
              <ChevronDown
                className={`hidden h-3.5 w-3.5 transition-transform sm:block ${
                  menuOpen ? "rotate-180" : ""
                }`}
              />
              {menuOpen ? (
                <X className="h-4 w-4 sm:hidden" />
              ) : (
                <Menu className="h-4 w-4 sm:hidden" />
              )}
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="fixed inset-x-4 top-16 z-50 rounded-2xl border border-border-subtle bg-surface p-3 shadow-2xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-80"
              >
                <div className="mb-2 border-b border-border-subtle pb-2 sm:hidden">
                  <Link
                    href="/"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium ${
                      pathname === "/"
                        ? "bg-accent-soft text-accent"
                        : "text-foreground hover:bg-surface-elevated"
                    }`}
                  >
                    Hub
                  </Link>
                </div>

                <div className="space-y-3">
                  {TOOL_CATEGORIES.map((category) => {
                    const items = TOOLS_REGISTRY.filter(
                      (t) => t.category === category
                    );
                    return (
                      <div key={category} className="space-y-1">
                        <p className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                          {category}
                        </p>
                        {items.map((tool) => {
                          const active = pathname === tool.href;
                          return (
                            <Link
                              key={tool.href}
                              href={tool.href}
                              role="menuitem"
                              onClick={() => setMenuOpen(false)}
                              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 transition-colors ${
                                active
                                  ? "bg-accent-soft text-accent"
                                  : "text-foreground hover:bg-surface-elevated"
                              }`}
                            >
                              <span className="shrink-0 text-accent">
                                <MenuToolIcon iconKey={tool.iconKey} />
                              </span>
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold">
                                  {tool.name}
                                </p>
                                <p className="truncate text-[11px] text-muted">
                                  {tool.subtitle}
                                </p>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="flex h-8.5 w-8.5 cursor-pointer items-center justify-center rounded-lg border border-border-subtle bg-surface text-muted transition-colors hover:border-accent/50 hover:text-accent"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </nav>
      </div>
    </header>
  );
}
