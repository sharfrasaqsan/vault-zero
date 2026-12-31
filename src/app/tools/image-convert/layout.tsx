import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Image Converter & Compressor — VaultZero",
  description:
    "Convert PNG, JPEG, and WebP images or batch-export to ZIP strictly inside browser memory. Target-size presets, 1:1 crop, SHA-256 preview, zero storage.",
  openGraph: {
    title: "Image Converter & Compressor — VaultZero",
    description:
      "Privacy-first client-side image format conversion and compression with zero uploads and instant memory purge.",
    type: "website",
  },
};

export default function ImageConvertLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
