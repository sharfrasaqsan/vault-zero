/**
 * Computes a SHA-256 hex digest directly in browser memory via Web Crypto API.
 * No bytes leave the device.
 */
export async function computeSha256(file: File | Blob | ArrayBuffer): Promise<string> {
  const buffer = file instanceof ArrayBuffer ? file : await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(digest));
  return hashArray.map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(2)} ${units[idx]}`;
}

export function replaceFileExtension(filename: string, newExt: string): string {
  const cleanExt = newExt.replace(/^\./, "");
  const lastDot = filename.lastIndexOf(".");
  if (lastDot <= 0) {
    return `${filename}.${cleanExt}`;
  }
  return `${filename.slice(0, lastDot)}.${cleanExt}`;
}
