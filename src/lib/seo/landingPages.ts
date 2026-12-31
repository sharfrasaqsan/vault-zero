export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://vaultzero.app"
).replace(/\/+$/, "");

export interface SeoFaq {
  question: string;
  answer: string;
}

export interface SeoLandingPage {
  slug: string;
  title: string;
  description: string;
  badge: string;
  h1: string;
  lead: string;
  toolHref: string;
  ctaLabel: string;
  highlights: string[];
  faqs: SeoFaq[];
}

export const SEO_LANDING_PAGES: SeoLandingPage[] = [
  {
    slug: "compress-image-under-500kb",
    title: "Compress Image Under 500KB Online (Private, No Upload) — VaultZero",
    description:
      "Compress JPEG and WebP images under 500KB strictly inside browser memory. No login, no uploads, no cloud storage, with instant SHA-256 verification.",
    badge: "Image Compression Preset",
    h1: "Compress images under 500KB privately in your browser.",
    lead: "Built for job portals, government forms, and email limits. VaultZero iteratively optimizes JPEG quality inside RAM so your photo never touches a server.",
    toolHref: "/tools/image-convert?preset=portal-500kb",
    ctaLabel: "Open 500KB Compressor",
    highlights: [
      "Pre-configured Portal ≤ 500KB (JPG) preset",
      "Magic-byte signature check & 4096px safety guard",
      "SHA-256 checksum preview & instant memory purge",
    ],
    faqs: [
      {
        question: "Are my photos uploaded to a server when compressing?",
        answer:
          "No. Compression runs locally via HTML5 Canvas in your browser memory. Nothing is uploaded, stored, or logged.",
      },
      {
        question: "What happens if an image cannot fit under 500KB?",
        answer:
          "VaultZero steps down quality automatically toward the minimum threshold and clearly notifies you if further resizing is needed.",
      },
    ],
  },
  {
    slug: "convert-png-to-webp",
    title: "Convert PNG to WebP Online (Zero Storage) — VaultZero",
    description:
      "Convert PNG images to crisp WebP at 80% quality in browser memory. Batch ZIP export supported, zero uploads, and no account required.",
    badge: "Format Conversion Preset",
    h1: "Convert PNG to WebP without uploading your files.",
    lead: "Shrink heavy PNG assets into fast, web-ready WebP files directly in your browser. Use single-file mode or bundle multiple images into a ZIP.",
    toolHref: "/tools/image-convert?preset=web-crisp",
    ctaLabel: "Open WebP Converter",
    highlights: [
      "Pre-configured Web Crisp (WebP 80%) preset",
      "Single file or opt-in Batch → ZIP export",
      "Zero server persistence & no login wall",
    ],
    faqs: [
      {
        question: "Can I convert multiple PNG files to WebP at once?",
        answer:
          "Yes. Switch to Batch → ZIP mode inside the image converter to process multiple images in memory and download a single ZIP.",
      },
      {
        question: "Do I need to create an account?",
        answer:
          "No. VaultZero requires no signup, no cookies for conversion, and no server storage.",
      },
    ],
  },
  {
    slug: "pdf-to-jpg-in-browser",
    title: "Convert PDF to JPG / PNG in Browser (No Upload) — VaultZero",
    description:
      "Render PDF pages to JPG, PNG, or WebP images locally in browser memory using pdfjs-dist. Download a single page or ZIP with zero cloud uploads.",
    badge: "PDF to Image",
    h1: "Convert PDF pages to JPG or PNG in your browser.",
    lead: "Turn invoices, slides, and scanned PDFs into crisp images right on your device. Powered by a self-hosted pdfjs-dist worker so nothing ever leaves your tab.",
    toolHref: "/tools/pdf-to-images",
    ctaLabel: "Open PDF to Images",
    highlights: [
      "Export as PNG, JPEG, or WebP at 1×, 1.5×, or 2× scale",
      "Optional page range selection (up to 25 pages per run)",
      "Single image download or in-memory ZIP via fflate",
    ],
    faqs: [
      {
        question: "Are my PDF pages uploaded to be converted to images?",
        answer:
          "No. Rendering runs locally on HTML5 Canvas via a self-hosted pdfjs-dist worker inside your browser.",
      },
      {
        question: "Can I convert only specific pages?",
        answer:
          "Yes. Enter a range such as 1-3, 5 to render only those pages into a ZIP or single image.",
      },
    ],
  },
  {
    slug: "merge-pdf-in-browser",
    title: "Merge PDF in Browser (Private, No Upload) — VaultZero",
    description:
      "Combine multiple PDF files in custom order strictly inside browser memory using pdf-lib. Encrypted PDF detection, metadata preview, and zero storage.",
    badge: "PDF Workflow",
    h1: "Merge PDFs in your browser with zero uploads.",
    lead: "Reorder and combine contracts, receipts, and reports right on your device. Powered by pdf-lib with SHA-256 verification before and after download.",
    toolHref: "/tools/pdf-tools",
    ctaLabel: "Open PDF Merger",
    highlights: [
      "Drag-and-drop multi-file merge with reorder controls",
      "Per-file %PDF signature check & encrypted PDF alerts",
      "Automatic Object URL revocation after download",
    ],
    faqs: [
      {
        question: "Is there a file size limit for merging PDFs?",
        answer:
          "Yes. Each file is capped at 15 MB to keep browser memory responsive across desktop and mobile devices.",
      },
      {
        question: "What happens if one PDF is password-protected?",
        answer:
          "VaultZero flags that specific file clearly while keeping your other valid PDFs in the queue.",
      },
    ],
  },
  {
    slug: "split-pdf-without-uploading",
    title: "Split PDF Without Uploading (In-Browser Tool) — VaultZero",
    description:
      "Extract specific pages or page ranges from a PDF locally in browser memory. Fast, private, no signup, and no cloud storage.",
    badge: "PDF Workflow",
    h1: "Split PDFs by page range without uploading.",
    lead: "Extract exact pages (like 1-2, 4) or rotate pages 90°/180°/270° in memory using pdf-lib. Perfect for sensitive documents that should never leave your device.",
    toolHref: "/tools/pdf-tools",
    ctaLabel: "Open PDF Splitter",
    highlights: [
      "Custom page range syntax (e.g. 1-3, 5)",
      "Inspect page count, title, and author metadata locally",
      "Zero disk persistence and instant memory purge",
    ],
    faqs: [
      {
        question: "Can I extract non-contiguous pages?",
        answer:
          "Yes. Enter comma-separated pages or ranges such as 1-2, 5, 8-9 to build a single extracted PDF.",
      },
      {
        question: "Are my PDF contents ever sent to an API?",
        answer:
          "No. Splitting runs 100% locally in your browser using pdf-lib.",
      },
    ],
  },
  {
    slug: "json-to-csv-online",
    title: "JSON to CSV & Markdown Table Converter (Private) — VaultZero",
    description:
      "Validate and format JSON, convert between JSON, CSV, and Markdown tables, and count Unicode-safe graphemes and UTF-8 bytes inside browser memory.",
    badge: "Developer Utility",
    h1: "Convert JSON to CSV or Markdown privately.",
    lead: "Paste sensitive payloads without worrying about server logs. VaultZero formats JSON, escapes CSV quotes properly, and measures Unicode-safe grapheme and UTF-8 byte counts locally.",
    toolHref: "/tools/text-json",
    ctaLabel: "Open JSON / CSV Tool",
    highlights: [
      "Bidirectional JSON ↔ CSV and JSON ↔ Markdown",
      "Live Unicode-safe grapheme & UTF-8 byte counter",
      "SHA-256 output fingerprint & clear/purge button",
    ],
    faqs: [
      {
        question: "Does it handle accented characters, CJK, and emoji correctly?",
        answer:
          "Yes. Grapheme counting uses Intl.Segmenter alongside UTF-8 byte length calculation via TextEncoder.",
      },
      {
        question: "Is pasted JSON ever sent over the network?",
        answer:
          "No. Formatting, validation, and table conversion execute purely inside your browser tab.",
      },
    ],
  },
];

export function getSeoLandingPage(slug: string): SeoLandingPage | undefined {
  return SEO_LANDING_PAGES.find((page) => page.slug === slug);
}
