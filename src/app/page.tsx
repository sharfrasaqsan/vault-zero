import Link from "next/link";
import {
  ArrowRight,
  Braces,
  Cpu,
  FileOutput,
  FilePlus2,
  FileText,
  Fingerprint,
  Image as ImageIcon,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { EphemeralBadge } from "@/components/EphemeralBadge";
import { MAX_FILE_SIZE_MB } from "@/lib/converters/constants";
import { SEO_LANDING_PAGES } from "@/lib/seo/landingPages";

const TOOL_CARDS = [
  {
    href: "/tools/image-convert",
    title: "Image Converter & Compressor",
    subtitle: "PNG · JPEG · WebP",
    description:
      "Convert formats and compress to a target quality or KB ceiling using HTML5 Canvas directly inside browser memory.",
    icon: ImageIcon,
    highlights: [
      "Magic-byte signature check",
      "Quality & target-KB compression",
      "Instant download & memory purge",
    ],
  },
  {
    href: "/tools/images-to-pdf",
    title: "Images to PDF",
    subtitle: "PNG · JPEG · WebP → PDF",
    description:
      "Combine multiple images into a single PDF with custom page size, orientation, and margins directly in browser memory.",
    icon: FilePlus2,
    highlights: [
      "Reorder images before generating PDF",
      "A4, Letter, or Fit-to-Image layouts",
      "SHA-256 preview & instant memory purge",
    ],
  },
  {
    href: "/tools/pdf-to-images",
    title: "PDF to Images",
    subtitle: "PDF → PNG · JPEG · WebP",
    description:
      "Render PDF pages to crisp images in browser memory using pdfjs-dist. Download a single page or a multi-page ZIP.",
    icon: FileOutput,
    highlights: [
      "1×, 1.5×, and 2× render scale options",
      "Custom page range & 25-page safety cap",
      "Self-hosted worker & instant memory purge",
    ],
  },
  {
    href: "/tools/pdf-tools",
    title: "PDF Merge, Split & Rotate",
    subtitle: "Powered by pdf-lib",
    description:
      "Combine multiple PDFs, extract custom page ranges, or rotate all pages locally with metadata inspection.",
    icon: FileText,
    highlights: [
      "Per-file validation & encrypted PDF alert",
      "Merge order, split ranges & 90°/180°/270° rotate",
      "SHA-256 integrity preview",
    ],
  },
  {
    href: "/tools/text-json",
    title: "JSON ↔ CSV / Markdown",
    subtitle: "UTF-8 & Unicode Safe",
    description:
      "Format and validate JSON, convert tables between CSV and Markdown, and inspect grapheme & UTF-8 byte counts.",
    icon: Braces,
    highlights: [
      "Unicode-safe grapheme counting",
      "RFC-style quoted CSV & Markdown tables",
      "SHA-256 checksum & instant memory purge",
    ],
  },
];

const GUARANTEES = [
  {
    icon: Lock,
    title: "No Login. No Signup.",
    body: "Open any tool and convert immediately. Zero accounts, zero cookies required for conversion, zero tracking walls.",
  },
  {
    icon: Cpu,
    title: "Browser Memory Only",
    body: "All image and PDF processing runs locally in RAM. Nothing is sent to cloud storage, a database, or a disk cache.",
  },
  {
    icon: Fingerprint,
    title: "SHA-256 & Magic Bytes",
    body: "Every file is verified by header signature (not extension alone) and fingerprinted client-side before processing.",
  },
];

export default function HomePage() {
  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="space-y-6">
        <EphemeralBadge compact />

        <div className="max-w-3xl space-y-4">
          <h1 className="text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Private file conversion with{" "}
            <span className="text-gold">zero storage</span>.
          </h1>
          <p className="text-base leading-relaxed text-muted sm:text-lg">
            Convert images and reshape PDFs directly in your browser. Files up
            to <span className="font-mono text-foreground">{MAX_FILE_SIZE_MB} MB</span>{" "}
            are verified by magic bytes, fingerprinted with SHA-256, and purged
            from memory the moment your download completes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            href="/tools/image-convert"
            className="inline-flex items-center gap-2 rounded-xl bg-gold px-5 py-2.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-gold-bright"
          >
            Convert an Image
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/tools/pdf-tools"
            className="inline-flex items-center gap-2 rounded-xl border border-border-subtle bg-surface px-5 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-gold/50 hover:text-gold"
          >
            Merge or Split PDF
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Tool Cards */}
      <section className="grid gap-5 md:grid-cols-2" aria-label="Converter tools">
        {TOOL_CARDS.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link
              key={tool.href}
              href={tool.href}
              className="group flex flex-col justify-between rounded-2xl border border-border-subtle bg-surface p-6 transition-all hover:border-gold/50 hover:bg-surface-elevated"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-gold/30 bg-gold-soft text-gold">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full border border-border-subtle bg-surface-elevated px-2.5 py-0.5 font-mono text-[11px] text-muted">
                    {tool.subtitle}
                  </span>
                </div>

                <div>
                  <h2 className="text-lg font-semibold text-foreground transition-colors group-hover:text-gold">
                    {tool.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">
                    {tool.description}
                  </p>
                </div>

                <ul className="space-y-1.5 text-xs text-muted">
                  {tool.highlights.map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <ShieldCheck className="h-3.5 w-3.5 text-gold" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 flex items-center gap-1.5 text-sm font-medium text-gold">
                Open tool
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>
          );
        })}
      </section>

      {/* Privacy Guarantee */}
      <section className="rounded-2xl border border-border-subtle bg-surface p-6 sm:p-8">
        <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-semibold text-foreground">
            Privacy Guarantee
          </h2>
          <span className="font-mono text-xs text-gold">
            0 bytes persisted · No fake progress bars
          </span>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {GUARANTEES.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="space-y-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-surface-elevated text-gold">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold text-foreground">
                  {item.title}
                </h3>
                <p className="text-xs leading-relaxed text-muted">
                  {item.body}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Popular Workflows (Internal SEO Links) */}
      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-foreground">
          Popular Workflows
        </h2>
        <div className="flex flex-wrap gap-2">
          {SEO_LANDING_PAGES.map((page) => (
            <Link
              key={page.slug}
              href={`/${page.slug}`}
              className="rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-xs font-medium text-muted transition-colors hover:border-gold/50 hover:text-gold"
            >
              {page.ctaLabel}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
