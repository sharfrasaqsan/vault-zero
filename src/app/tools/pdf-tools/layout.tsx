import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "PDF Merge, Split & Rotate — VaultZero",
  description:
    "Merge, split by page range, or rotate PDFs locally using pdf-lib. Encrypted PDF detection, metadata preview, SHA-256 verification, zero storage.",
  openGraph: {
    title: "PDF Merge, Split & Rotate — VaultZero",
    description:
      "Privacy-first PDF tools running 100% inside browser memory. No login, no uploads, no disk persistence.",
    type: "website",
  },
};

export default function PdfToolsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
