export type ToolCategory = "Image" | "PDF" | "Data & QR";

export interface ToolItem {
  href: string;
  name: string;
  subtitle: string;
  category: ToolCategory;
  iconKey:
    | "image-convert"
    | "images-to-pdf"
    | "pdf-to-images"
    | "pdf-tools"
    | "text-json"
    | "qr-tools";
  keywords: string[];
}

export const TOOL_CATEGORIES: ToolCategory[] = ["Image", "PDF", "Data & QR"];

export const TOOLS_REGISTRY: ToolItem[] = [
  {
    href: "/tools/image-convert",
    name: "Image Converter",
    subtitle: "PNG · JPEG · WebP",
    category: "Image",
    iconKey: "image-convert",
    keywords: ["image", "png", "jpg", "jpeg", "webp", "compress", "zip", "crop", "500kb"],
  },
  {
    href: "/tools/images-to-pdf",
    name: "Images to PDF",
    subtitle: "Combine images into PDF",
    category: "Image",
    iconKey: "images-to-pdf",
    keywords: ["image", "pdf", "jpg", "png", "webp", "combine", "a4", "letter"],
  },
  {
    href: "/tools/pdf-to-images",
    name: "PDF to Images",
    subtitle: "Render pages to PNG/ZIP",
    category: "PDF",
    iconKey: "pdf-to-images",
    keywords: ["pdf", "image", "png", "jpg", "webp", "zip", "render", "extract"],
  },
  {
    href: "/tools/pdf-tools",
    name: "PDF Merge & Split",
    subtitle: "Merge, split & rotate pages",
    category: "PDF",
    iconKey: "pdf-tools",
    keywords: ["pdf", "merge", "split", "rotate", "combine", "pages", "document"],
  },
  {
    href: "/tools/text-json",
    name: "JSON & Text Tools",
    subtitle: "CSV · Markdown · UTF-8 bytes",
    category: "Data & QR",
    iconKey: "text-json",
    keywords: ["json", "csv", "markdown", "table", "text", "bytes", "utf8", "unicode", "format"],
  },
  {
    href: "/tools/qr-tools",
    name: "QR Generator & Reader",
    subtitle: "Encode & decode QR PNGs",
    category: "Data & QR",
    iconKey: "qr-tools",
    keywords: ["qr", "qrcode", "scan", "decode", "read", "generate", "png", "barcode"],
  },
];
