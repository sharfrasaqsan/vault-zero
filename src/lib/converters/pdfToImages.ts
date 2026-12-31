import { zipSync } from "fflate";
import type { SupportedImageMime } from "./constants";
import { EncryptedPdfError } from "./pdfTools";

export const MAX_RENDER_PAGES = 25;

export type PdfRenderScale = 1 | 1.5 | 2;

export interface PdfToImagesOptions {
  targetMime: SupportedImageMime;
  scale: PdfRenderScale;
  quality: number; // 0.1 - 1.0 (for JPEG/WebP)
  zeroBasedPageIndices?: number[]; // If omitted, renders all pages up to MAX_RENDER_PAGES
}

export interface PdfToImagesResult {
  blob: Blob;
  filename: string;
  pageCount: number;
  isZip: boolean;
}

function getExtension(mime: SupportedImageMime): string {
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/webp") return "webp";
  return "png";
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: SupportedImageMime,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("CANVAS_EXPORT_FAILED"));
          return;
        }
        resolve(blob);
      },
      mime,
      mime === "image/png" ? undefined : quality
    );
  });
}

async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  // Self-hosted worker copied from the exact installed pdfjs-dist version
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  return pdfjs;
}

function isPasswordError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.name === "PasswordException" || /password|encrypt/i.test(err.message)
  );
}

/**
 * Inspects a PDF page count in browser memory using pdfjs-dist.
 * Throws EncryptedPdfError if password-protected / encrypted.
 */
export async function getPdfRenderPageCount(file: File): Promise<number> {
  const pdfjs = await loadPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data });

  try {
    const doc = await loadingTask.promise;
    const count = doc.numPages;
    void doc.cleanup();
    return count;
  } catch (err) {
    if (isPasswordError(err)) {
      throw new EncryptedPdfError();
    }
    throw err;
  } finally {
    void loadingTask.destroy();
  }
}

/**
 * Renders selected PDF pages to PNG/JPEG/WebP strictly in browser memory.
 * Releases canvas dimensions after every page. Returns a single image blob for
 * 1 page, or an in-memory fflate ZIP blob for multiple pages.
 */
export async function renderPdfToImagesInMemory(
  file: File,
  options: PdfToImagesOptions
): Promise<PdfToImagesResult> {
  const pdfjs = await loadPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({ data });

  let doc;
  try {
    doc = await loadingTask.promise;
  } catch (err) {
    void loadingTask.destroy();
    if (isPasswordError(err)) {
      throw new EncryptedPdfError();
    }
    throw err;
  }

  try {
    const totalPages = doc.numPages;
    const rawIndices =
      options.zeroBasedPageIndices && options.zeroBasedPageIndices.length > 0
        ? options.zeroBasedPageIndices
        : Array.from(
            { length: Math.min(totalPages, MAX_RENDER_PAGES) },
            (_, i) => i
          );

    const cappedIndices = rawIndices.slice(0, MAX_RENDER_PAGES);
    const ext = getExtension(options.targetMime);
    const baseName = file.name.replace(/\.pdf$/i, "") || "document";

    if (cappedIndices.length === 1) {
      const pageNum = cappedIndices[0] + 1;
      const page = await doc.getPage(pageNum);
      const viewport = page.getViewport({ scale: options.scale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("CANVAS_CONTEXT_UNAVAILABLE");
      }

      if (options.targetMime === "image/jpeg") {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      await page.render({
        canvas,
        canvasContext: ctx,
        viewport,
      }).promise;

      const blob = await canvasToBlob(canvas, options.targetMime, options.quality);
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();

      return {
        blob,
        filename: `${baseName}-page-${pageNum}.${ext}`,
        pageCount: 1,
        isZip: false,
      };
    }

    const zipEntries: Record<string, Uint8Array> = {};
    const padWidth = String(totalPages).length;

    for (const zeroIdx of cappedIndices) {
      const pageNum = zeroIdx + 1;
      const page = await doc.getPage(pageNum);
      const viewport = page.getViewport({ scale: options.scale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("CANVAS_CONTEXT_UNAVAILABLE");
      }

      if (options.targetMime === "image/jpeg") {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      await page.render({
        canvas,
        canvasContext: ctx,
        viewport,
      }).promise;

      const blob = await canvasToBlob(canvas, options.targetMime, options.quality);
      const entryName = `${baseName}-page-${String(pageNum).padStart(padWidth, "0")}.${ext}`;
      zipEntries[entryName] = new Uint8Array(await blob.arrayBuffer());

      // Release canvas bitmap memory immediately after each page
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();
    }

    const zipped = zipSync(zipEntries, { level: 0 });
    const zipBuffer = zipped.buffer.slice(
      zipped.byteOffset,
      zipped.byteOffset + zipped.byteLength
    ) as ArrayBuffer;

    return {
      blob: new Blob([zipBuffer], { type: "application/zip" }),
      filename: `${baseName}-pages-${ext}.zip`,
      pageCount: cappedIndices.length,
      isZip: true,
    };
  } finally {
    void doc.cleanup();
    void loadingTask.destroy();
  }
}
