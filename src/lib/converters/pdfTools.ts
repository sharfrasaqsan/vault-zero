import { PDFDocument, degrees } from "pdf-lib";

export interface PdfInspectionResult {
  pageCount: number;
  title?: string;
  author?: string;
}

export class EncryptedPdfError extends Error {
  constructor() {
    super("PDF_ENCRYPTED");
    this.name = "EncryptedPdfError";
  }
}

async function loadPdfStrict(file: File): Promise<PDFDocument> {
  const bytes = await file.arrayBuffer();
  try {
    return await PDFDocument.load(bytes, { ignoreEncryption: false });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (/encrypt/i.test(message)) {
      throw new EncryptedPdfError();
    }
    throw err;
  }
}

function pdfBytesToBlob(outputBytes: Uint8Array): Blob {
  const buffer = outputBytes.buffer.slice(
    outputBytes.byteOffset,
    outputBytes.byteOffset + outputBytes.byteLength
  ) as ArrayBuffer;
  return new Blob([buffer], { type: "application/pdf" });
}

/**
 * Inspects a PDF in browser memory and returns its page count plus optional metadata.
 */
export async function inspectPdfInMemory(
  file: File
): Promise<PdfInspectionResult> {
  const doc = await loadPdfStrict(file);
  const title = doc.getTitle()?.trim() || undefined;
  const author = doc.getAuthor()?.trim() || undefined;

  return {
    pageCount: doc.getPageCount(),
    title,
    author,
  };
}

/**
 * Merges multiple PDF files strictly in browser memory using pdf-lib.
 */
export async function mergePdfsInMemory(files: File[]): Promise<Blob> {
  const mergedDoc = await PDFDocument.create();

  for (const file of files) {
    const sourceDoc = await loadPdfStrict(file);
    const pageIndices = sourceDoc.getPageIndices();
    const copiedPages = await mergedDoc.copyPages(sourceDoc, pageIndices);
    for (const page of copiedPages) {
      mergedDoc.addPage(page);
    }
  }

  const outputBytes = await mergedDoc.save();
  return pdfBytesToBlob(outputBytes);
}

/**
 * Parses a human-friendly page range string such as "1-3, 5, 7-8"
 * into sorted, deduplicated 0-based page indices.
 */
export function parsePageRange(input: string, maxPage: number): number[] | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const segments = trimmed
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length === 0) return null;

  const indices = new Set<number>();

  for (const segment of segments) {
    if (/^\d+$/.test(segment)) {
      const page = Number(segment);
      if (page < 1 || page > maxPage) return null;
      indices.add(page - 1);
      continue;
    }

    const match = /^(\d+)\s*-\s*(\d+)$/.exec(segment);
    if (!match) return null;

    const start = Number(match[1]);
    const end = Number(match[2]);
    if (start < 1 || end > maxPage || start > end) return null;

    for (let p = start; p <= end; p++) {
      indices.add(p - 1);
    }
  }

  if (indices.size === 0) return null;
  return Array.from(indices).sort((a, b) => a - b);
}

/**
 * Extracts selected 0-based page indices from a PDF strictly in browser memory.
 */
export async function splitPdfInMemory(
  file: File,
  zeroBasedPageIndices: number[]
): Promise<Blob> {
  const sourceDoc = await loadPdfStrict(file);
  const targetDoc = await PDFDocument.create();

  const copiedPages = await targetDoc.copyPages(sourceDoc, zeroBasedPageIndices);
  for (const page of copiedPages) {
    targetDoc.addPage(page);
  }

  const outputBytes = await targetDoc.save();
  return pdfBytesToBlob(outputBytes);
}

/**
 * Rotates all pages in a PDF by 90, 180, or 270 degrees clockwise in browser memory.
 */
export async function rotateAllPdfPagesInMemory(
  file: File,
  rotationDegrees: 90 | 180 | 270
): Promise<Blob> {
  const doc = await loadPdfStrict(file);
  for (const page of doc.getPages()) {
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + rotationDegrees) % 360));
  }
  const outputBytes = await doc.save();
  return pdfBytesToBlob(outputBytes);
}

/**
 * Rebuilds a PDF using an explicit ordered list of 0-based page indices
 * (supporting both reordering and deleting pages) strictly in browser memory.
 */
export async function organizePdfPagesInMemory(
  file: File,
  zeroBasedOrder: number[]
): Promise<Blob> {
  if (zeroBasedOrder.length === 0) {
    throw new Error("PDF_NO_PAGES_SELECTED");
  }

  const sourceDoc = await loadPdfStrict(file);
  const targetDoc = await PDFDocument.create();
  const copiedPages = await targetDoc.copyPages(sourceDoc, zeroBasedOrder);
  for (const page of copiedPages) {
    targetDoc.addPage(page);
  }

  const outputBytes = await targetDoc.save();
  return pdfBytesToBlob(outputBytes);
}
