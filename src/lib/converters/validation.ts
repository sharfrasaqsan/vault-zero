import {
  ERROR_MESSAGES,
  MAX_FILE_SIZE_BYTES,
  SUPPORTED_IMAGE_MIMES,
  SUPPORTED_PDF_MIME,
  type SupportedImageMime,
} from "./constants";

export type AllowedMime = SupportedImageMime | typeof SUPPORTED_PDF_MIME;

export interface ValidationResult {
  valid: boolean;
  detectedMime?: AllowedMime;
  error?: string;
}

/**
 * Inspects file header magic bytes rather than trusting extension or browser MIME alone.
 */
export function detectMimeFromMagicBytes(bytes: Uint8Array): AllowedMime | null {
  if (bytes.length < 4) {
    return null;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }

  // WebP: RIFF....WEBP (bytes 0-3: "RIFF", bytes 8-11: "WEBP")
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  ) {
    return "image/webp";
  }

  // PDF: %PDF- (25 50 44 46 2D)
  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return "application/pdf";
  }

  return null;
}

async function readHeaderBytes(file: File, length = 16): Promise<Uint8Array> {
  const slice = file.slice(0, length);
  const buffer = await slice.arrayBuffer();
  return new Uint8Array(buffer);
}

export async function validateFile(
  file: File,
  allowedMimes: readonly AllowedMime[]
): Promise<ValidationResult> {
  if (file.size === 0) {
    return { valid: false, error: ERROR_MESSAGES.emptyFile };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    const actualMb = (file.size / (1024 * 1024)).toFixed(1);
    return { valid: false, error: ERROR_MESSAGES.fileTooLarge(actualMb) };
  }

  const allowedLabel = allowedMimes
    .map((m) => m.replace("image/", "").replace("application/", "").toUpperCase())
    .join(", ");

  // Check declared MIME when browser provides one
  if (file.type && !allowedMimes.includes(file.type as AllowedMime)) {
    return { valid: false, error: ERROR_MESSAGES.unsupportedMime(allowedLabel) };
  }

  // Always verify actual magic bytes in memory
  const header = await readHeaderBytes(file);
  const detectedMime = detectMimeFromMagicBytes(header);

  if (!detectedMime || !allowedMimes.includes(detectedMime)) {
    return {
      valid: false,
      error: file.type
        ? ERROR_MESSAGES.magicBytesMismatch
        : ERROR_MESSAGES.unsupportedMime(allowedLabel),
    };
  }

  // If browser supplied a MIME, confirm it matches the magic byte signature
  if (file.type && file.type !== detectedMime) {
    return { valid: false, error: ERROR_MESSAGES.magicBytesMismatch };
  }

  return { valid: true, detectedMime };
}

export function validateImageFile(file: File): Promise<ValidationResult> {
  return validateFile(file, SUPPORTED_IMAGE_MIMES);
}

export function validatePdfFile(file: File): Promise<ValidationResult> {
  return validateFile(file, [SUPPORTED_PDF_MIME]);
}
