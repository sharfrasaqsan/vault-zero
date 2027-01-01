import QRCode from "qrcode";
import jsQR from "jsqr";

export type QrErrorCorrection = "L" | "M" | "Q" | "H";

export interface QrGenerateOptions {
  text: string;
  size: number; // px (e.g. 256, 512, 1024)
  margin: number; // quiet zone modules
  errorCorrectionLevel: QrErrorCorrection;
  darkColor: string;
  lightColor: string;
}

export interface QrGenerateResult {
  blob: Blob;
  width: number;
}

export interface QrDecodeResult {
  data: string;
  width: number;
  height: number;
}

const MAX_DECODE_DIMENSION = 2048;

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("QR_EXPORT_FAILED"));
        return;
      }
      resolve(blob);
    }, "image/png");
  });
}

/**
 * Generates a QR code PNG Blob strictly inside browser memory.
 */
export async function generateQrPngInMemory(
  options: QrGenerateOptions
): Promise<QrGenerateResult> {
  const canvas = document.createElement("canvas");
  await QRCode.toCanvas(canvas, options.text, {
    width: options.size,
    margin: options.margin,
    errorCorrectionLevel: options.errorCorrectionLevel,
    color: {
      dark: options.darkColor,
      light: options.lightColor,
    },
  });

  const blob = await canvasToPngBlob(canvas);
  const width = canvas.width;

  // Release canvas bitmap memory immediately
  canvas.width = 0;
  canvas.height = 0;

  return { blob, width };
}

function loadImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("IMAGE_DECODE_FAILED"));
    img.src = objectUrl;
  });
}

/**
 * Decodes a QR code from an image file strictly inside browser memory using jsQR.
 * Downscales very large images to protect mobile RAM and releases canvas immediately.
 */
export async function decodeQrFromImageInMemory(
  file: File
): Promise<QrDecodeResult | null> {
  const tempUrl = URL.createObjectURL(file);

  try {
    const img = await loadImageElement(tempUrl);
    const originalWidth = img.naturalWidth;
    const originalHeight = img.naturalHeight;

    let width = originalWidth;
    let height = originalHeight;
    const longest = Math.max(originalWidth, originalHeight);
    if (longest > MAX_DECODE_DIMENSION) {
      const scale = MAX_DECODE_DIMENSION / longest;
      width = Math.max(1, Math.round(originalWidth * scale));
      height = Math.max(1, Math.round(originalHeight * scale));
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("CANVAS_CONTEXT_UNAVAILABLE");
    }

    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: "attemptBoth",
    });

    canvas.width = 0;
    canvas.height = 0;

    if (!decoded) {
      return null;
    }

    return {
      data: decoded.data,
      width: originalWidth,
      height: originalHeight,
    };
  } finally {
    URL.revokeObjectURL(tempUrl);
  }
}
