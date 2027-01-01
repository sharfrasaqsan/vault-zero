import Link from "next/link";
import { Cpu, Lock, Zap } from "lucide-react";
import { EphemeralBadge } from "@/components/EphemeralBadge";
import { ToolDirectory } from "@/components/ToolDirectory";
import { MAX_FILE_SIZE_MB } from "@/lib/converters/constants";
import { SEO_LANDING_PAGES } from "@/lib/seo/landingPages";

const STEPS = [
  { num: "1", label: "Pick your file" },
  { num: "2", label: "Choose what you want" },
  { num: "3", label: "Download instantly" },
];

const GUARANTEES = [
  { icon: Lock, label: "No signup or login" },
  { icon: Cpu, label: "Files never leave your device" },
  { icon: Zap, label: "Instant browser conversion" },
];

export default function HomePage() {
  return (
    <div className="space-y-8">
      {/* Friendly Above-the-Fold Hero */}
      <section className="space-y-3">
        <EphemeralBadge compact />
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Convert images &amp; PDFs{" "}
            <span className="text-accent">safely in seconds.</span>
          </h1>
          <p className="text-sm text-muted">
            Free, simple, and private — works on files up to{" "}
            <span className="font-medium text-foreground">{MAX_FILE_SIZE_MB} MB</span>{" "}
            without uploading anything.
          </p>
        </div>

        {/* Simple 3-Step Visual Strip */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs text-muted">
          {STEPS.map((step) => (
            <span key={step.num} className="inline-flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent">
                {step.num}
              </span>
              <span className="font-medium text-foreground/90">
                {step.label}
              </span>
            </span>
          ))}
        </div>
      </section>

      {/* Instant Search + Filter + Compact 3-Col Tool Grid */}
      <ToolDirectory />

      {/* Compact Privacy Strip */}
      <section
        aria-label="Privacy promise"
        className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-xl border border-border-subtle bg-surface px-4 py-3 text-xs text-muted"
      >
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {GUARANTEES.map((item) => {
            const Icon = item.icon;
            return (
              <span key={item.label} className="inline-flex items-center gap-1.5">
                <Icon className="h-3.5 w-3.5 text-accent" />
                <span className="font-medium text-foreground/90">
                  {item.label}
                </span>
              </span>
            );
          })}
        </div>
        <span className="text-[11px] font-medium text-accent">
          Always free
        </span>
      </section>

      {/* Popular Workflows (Internal SEO Links) */}
      <section className="space-y-2.5" aria-label="Popular tasks">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
          Popular Tasks
        </h2>
        <div className="flex flex-wrap gap-2">
          {SEO_LANDING_PAGES.map((page) => (
            <Link
              key={page.slug}
              href={`/${page.slug}`}
              className="rounded-lg border border-border-subtle bg-surface px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-accent/50 hover:text-accent"
            >
              {page.ctaLabel}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
