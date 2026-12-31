import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PDF to Images Converter (PNG / JPEG / WebP) — VaultZero",
  description:
    "Render PDF pages to PNG, JPEG, or WebP images strictly inside browser memory using pdfjs-dist. Export a single image or ZIP with zero uploads.",
  openGraph: {
    title: "PDF to Images Converter — VaultZero",
    description:
      "Privacy-first client-side PDF to image renderer with page ranges, scale controls, SHA-256 preview, and instant memory purge.",
    type: "website",
  },
};

export default function PdfToImagesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
