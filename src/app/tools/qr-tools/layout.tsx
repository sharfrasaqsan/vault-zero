import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "QR Code Generator & Reader (Zero Storage) — VaultZero",
  description:
    "Generate high-resolution QR code PNGs or decode QR images strictly inside browser memory. No login, no uploads, no server storage, with SHA-256 preview.",
  openGraph: {
    title: "QR Code Generator & Reader — VaultZero",
    description:
      "Privacy-first client-side QR code generator and decoder running 100% inside browser memory with instant memory purge.",
    type: "website",
  },
};

export default function QrToolsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
