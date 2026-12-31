export const MAX_FILE_SIZE_MB = 15;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

export const SUPPORTED_IMAGE_MIMES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export type SupportedImageMime = (typeof SUPPORTED_IMAGE_MIMES)[number];

export const IMAGE_FORMAT_OPTIONS: Array<{
  mime: SupportedImageMime;
  label: string;
  ext: string;
  supportsLossyQuality: boolean;
}> = [
  { mime: "image/webp", label: "WebP", ext: "webp", supportsLossyQuality: true },
  { mime: "image/jpeg", label: "JPEG", ext: "jpg", supportsLossyQuality: true },
  { mime: "image/png", label: "PNG", ext: "png", supportsLossyQuality: false },
];

export const SUPPORTED_PDF_MIME = "application/pdf" as const;

export const ERROR_MESSAGES = {
  fileTooLarge: (actualMb: string): string =>
    `File size (${actualMb} MB) exceeds the ${MAX_FILE_SIZE_MB} MB browser-memory limit.`,
  emptyFile: "The selected file is empty (0 bytes).",
  unsupportedMime: (allowed: string): string =>
    `Unsupported file type. Allowed formats: ${allowed}.`,
  magicBytesMismatch:
    "File signature (magic bytes) does not match its declared type. Conversion blocked for safety.",
  decodeError:
    "Could not decode this image in browser memory. It may be corrupted.",
  pdfInvalid: "Could not read this PDF document. It may be corrupted.",
  pdfEncrypted:
    "This PDF is password-protected / encrypted. Remove its password before processing in browser memory.",
  pdfRangeInvalid: (maxPage: number): string =>
    `Enter a valid page range between 1 and ${maxPage} (e.g., 1-2, 4).`,
  pdfMinFilesForMerge: "Select at least 2 valid PDF files to merge.",
} as const;
