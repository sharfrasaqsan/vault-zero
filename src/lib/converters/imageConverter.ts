import type { SupportedImageMime } from "./constants";

export const DEFAULT_MAX_DIMENSION = 4096;

export interface ImageConvertOptions {
  targetMime: SupportedImageMime;
  quality: number; // 0.1 to 1.0 (used for JPEG/WebP)
  targetSizeKB?: number | null; // Optional target file size ceiling for lossy formats
  maxDimension?: number; // Guard against oversized canvases crashing mobile RAM
  squareCrop?: boolean; // Optional center-crop to 1:1 (Passport/ID style)
  watermarkText?: string; // Optional light text stamp (e.g. DRAFT, COPY)
}

export interface ImageConvertResult {
  blob: Blob;
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
  downscaled: boolean;
  croppedToSquare: boolean;
  appliedQuality: number;
  targetMet: boolean;
}

function loadImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("IMAGE_DECODE_FAILED"));
    img.src = objectUrl;
  });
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
      quality
    );
  });
}

/**
 * Converts and compresses an image strictly in browser memory using HTML5 Canvas.
 * Guards against oversized dimensions (default 4096px) to avoid mobile RAM crashes.
 */
export async function convertImageInMemory(
  file: File,
  options: ImageConvertOptions
): Promise<ImageConvertResult> {
  const tempUrl = URL.createObjectURL(file);

  try {
    const img = await loadImageElement(tempUrl);
    const originalWidth = img.naturalWidth;
    const originalHeight = img.naturalHeight;

    // Source crop region (optional center 1:1 square crop)
    let sx = 0;
    let sy = 0;
    let sw = originalWidth;
    let sh = originalHeight;
    let croppedToSquare = false;

    if (options.squareCrop && originalWidth !== originalHeight) {
      const side = Math.min(originalWidth, originalHeight);
      sx = Math.floor((originalWidth - side) / 2);
      sy = Math.floor((originalHeight - side) / 2);
      sw = side;
      sh = side;
      croppedToSquare = true;
    }

    // Apply maxDimension guard
    const maxDim =
      options.maxDimension && options.maxDimension > 0
        ? options.maxDimension
        : DEFAULT_MAX_DIMENSION;
    const longestSide = Math.max(sw, sh);
    let width = sw;
    let height = sh;
    let downscaled = false;

    if (longestSide > maxDim) {
      const scale = maxDim / longestSide;
      width = Math.max(1, Math.round(sw * scale));
      height = Math.max(1, Math.round(sh * scale));
      downscaled = true;
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("CANVAS_CONTEXT_UNAVAILABLE");
    }

    // JPEG has no alpha channel; fill transparent regions with white for clean output
    if (options.targetMime === "image/jpeg") {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);
    }

    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);

    const stamp = options.watermarkText?.trim();
    if (stamp) {
      const fontSize = Math.max(14, Math.round(Math.min(width, height) * 0.045));
      const pad = Math.round(fontSize * 0.8);
      ctx.save();
      ctx.font = `600 ${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
      ctx.shadowBlur = Math.max(2, Math.round(fontSize * 0.12));
      ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
      ctx.fillText(stamp.slice(0, 48), width - pad, height - pad);
      ctx.restore();
    }

    const supportsQuality = options.targetMime !== "image/png";
    const appliedQuality = Math.min(1, Math.max(0.1, options.quality));

    if (!supportsQuality) {
      const blob = await canvasToBlob(canvas, options.targetMime);
      const targetBytes =
        options.targetSizeKB && options.targetSizeKB > 0
          ? options.targetSizeKB * 1024
          : null;
      canvas.width = 0;
      canvas.height = 0;
      return {
        blob,
        originalWidth,
        originalHeight,
        width,
        height,
        downscaled,
        croppedToSquare,
        appliedQuality: 1,
        targetMet: targetBytes ? blob.size <= targetBytes : true,
      };
    }

    let bestBlob = await canvasToBlob(canvas, options.targetMime, appliedQuality);
    const targetBytes =
      options.targetSizeKB && options.targetSizeKB > 0
        ? options.targetSizeKB * 1024
        : null;

    if (!targetBytes || bestBlob.size <= targetBytes) {
      canvas.width = 0;
      canvas.height = 0;
      return {
        blob: bestBlob,
        originalWidth,
        originalHeight,
        width,
        height,
        downscaled,
        croppedToSquare,
        appliedQuality,
        targetMet: true,
      };
    }

    // Iteratively step down quality to meet target size in KB
    let low = 0.1;
    let high = appliedQuality;
    let bestQuality = appliedQuality;
    let foundMeetingTarget = false;

    for (let i = 0; i < 6; i++) {
      const mid = Number(((low + high) / 2).toFixed(2));
      const candidate = await canvasToBlob(canvas, options.targetMime, mid);

      if (candidate.size <= targetBytes) {
        bestBlob = candidate;
        bestQuality = mid;
        foundMeetingTarget = true;
        low = mid;
      } else {
        high = mid;
        if (!foundMeetingTarget && candidate.size < bestBlob.size) {
          bestBlob = candidate;
          bestQuality = mid;
        }
      }
    }

    // Zero canvas dimensions to help release GPU/bitmap memory promptly
    canvas.width = 0;
    canvas.height = 0;

    return {
      blob: bestBlob,
      originalWidth,
      originalHeight,
      width,
      height,
      downscaled,
      croppedToSquare,
      appliedQuality: bestQuality,
      targetMet: bestBlob.size <= targetBytes,
    };
  } finally {
    URL.revokeObjectURL(tempUrl);
  }
}
