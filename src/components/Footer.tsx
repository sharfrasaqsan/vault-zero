import Link from "next/link";
import { Lock } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-border-subtle bg-background">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs text-muted sm:flex-row sm:px-6">
        <p className="flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-accent" />
          Zero-Storage Architecture — No login, no uploads, no disk persistence.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <Link href="/tools/image-convert" className="hover:text-foreground">
            Image Converter
          </Link>
          <Link href="/tools/images-to-pdf" className="hover:text-foreground">
            Images to PDF
          </Link>
          <Link href="/tools/pdf-to-images" className="hover:text-foreground">
            PDF to Images
          </Link>
          <Link href="/tools/pdf-tools" className="hover:text-foreground">
            PDF Tools
          </Link>
          <Link href="/tools/text-json" className="hover:text-foreground">
            JSON / Text
          </Link>
          <Link href="/tools/qr-tools" className="hover:text-foreground">
            QR Tools
          </Link>
          <Link href="/api/health" className="font-mono hover:text-foreground">
            /api/health
          </Link>
        </div>
      </div>
    </footer>
  );
}
