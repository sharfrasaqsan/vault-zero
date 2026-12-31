import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "JSON ↔ CSV / Markdown & Byte Counter — VaultZero",
  description:
    "Validate and format JSON, convert between CSV and Markdown tables, and count Unicode-safe graphemes and UTF-8 bytes strictly in browser memory.",
  openGraph: {
    title: "JSON ↔ CSV / Markdown & Byte Counter — VaultZero",
    description:
      "Zero-storage browser-memory data formatter and Unicode-safe UTF-8 byte counter with SHA-256 integrity preview.",
    type: "website",
  },
};

export default function TextJsonLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
