import { PDFDocument, type PDFImage } from "pdf-lib";
import { convertImageInMemory, DEFAULT_MAX_DIMENSION } from "./imageConverter";

export type PdfPageSizeOption = "a4" | "letter" | "fit";
export type PdfOrientationOption = "auto" | "portrait" | "landscape";
export type PdfMarginOption = "none" | "small" | "medium";

export interface ImagesToPdfOptions {
  pageSize: PdfPageSizeOption;
  orientation: PdfOrientationOption;
  margin: PdfMarginOption;
}

export interface ImagesToPdfResult {
  blob: Blob;
  pageCount: number;
}

// Standard PDF dimensions in points (1 inch = 72 pt)
const PAGE_DIMENSIONS: Record<"a4" | "letter", [number, number]> = {
  a4: [595.28, 841.89],
  letter: [612, 792],
};

const MARGIN_POINTS: Record<PdfMarginOption, number> = {
  none: 0,
  small: 24,
  medium: 48,
};

async function embedImageIntoPdf(
  pdfDoc: PDFDocument,
  file: File
): Promise<PDFImage> {
  if (file.type === "image/png") {
    const bytes = await file.arrayBuffer();
    return pdfDoc.embedPng(bytes);
  }

  if (file.type === "image/jpeg") {
    const bytes = await file.arrayBuffer();
    return pdfDoc.embedJpg(bytes);
  }

  // WebP (or any browser-decoded fallback): convert to PNG in browser memory first
  const converted = await convertImageInMemory(file, {
    targetMime: "image/png",
    quality: 1,
    maxDimension: DEFAULT_MAX_DIMENSION,
  });
  const bytes = await converted.blob.arrayBuffer();
  return pdfDoc.embedPng(bytes);
}

/**
 * Combines multiple validated images (PNG, JPEG, WebP) into a single PDF
 * strictly inside browser memory using pdf-lib.
 */
export async function imagesToPdfInMemory(
  files: File[],
  options: ImagesToPdfOptions
): Promise<ImagesToPdfResult> {
  const pdfDoc = await PDFDocument.create();
  const marginPt = MARGIN_POINTS[options.margin];

  for (const file of files) {
    const embedded = await embedImageIntoPdf(pdfDoc, file);
    const imgWidth = embedded.width;
    const imgHeight = embedded.height;

    let pageWidth: number;
    let pageHeight: number;

    if (options.pageSize === "fit") {
      pageWidth = imgWidth + marginPt * 2;
      pageHeight = imgHeight + marginPt * 2;
    } else {
      const [baseShort, baseLong] = PAGE_DIMENSIONS[options.pageSize];
      const isImageLandscape = imgWidth > imgHeight;

      const useLandscape =
        options.orientation === "landscape" ||
        (options.orientation === "auto" && isImageLandscape);

      pageWidth = useLandscape ? baseLong : baseShort;
      pageHeight = useLandscape ? baseShort : baseLong;
    }

    const page = pdfDoc.addPage([pageWidth, pageHeight]);

    const drawableWidth = Math.max(1, pageWidth - marginPt * 2);
    const drawableHeight = Math.max(1, pageHeight - marginPt * 2);

    const scale = Math.min(drawableWidth / imgWidth, drawableHeight / imgHeight);
    const renderWidth = imgWidth * scale;
    const renderHeight = imgHeight * scale;

    const x = (pageWidth - renderWidth) / 2;
    const y = (pageHeight - renderHeight) / 2;

    page.drawImage(embedded, {
      x,
      y,
      width: renderWidth,
      height: renderHeight,
    });
  }

  const outputBytes = await pdfDoc.save();
  const buffer = outputBytes.buffer.slice(
    outputBytes.byteOffset,
    outputBytes.byteOffset + outputBytes.byteLength
  ) as ArrayBuffer;

  return {
    blob: new Blob([buffer], { type: "application/pdf" }),
    pageCount: pdfDoc.getPageCount(),
  };
}
