import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Images to PDF Converter — VaultZero",
  description:
    "Combine PNG, JPEG, and WebP images into a single PDF strictly inside browser memory. Choose page size, orientation, and margins with zero uploads.",
  openGraph: {
    title: "Images to PDF Converter — VaultZero",
    description:
      "Privacy-first client-side Images to PDF builder with magic-byte validation, SHA-256 preview, and instant memory purge.",
    type: "website",
  },
};

export default function ImagesToPdfLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
