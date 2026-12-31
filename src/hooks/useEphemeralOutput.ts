"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface EphemeralOutputData<TMeta = Record<string, never>> {
  blob: Blob;
  url: string;
  filename: string;
  sha256: string;
  meta: TMeta;
}

/**
 * Centralizes Object URL lifecycle, unmount cleanup, and download-and-purge
 * confirmation state so converter routes never leak Blob references in memory.
 */
export function useEphemeralOutput<TMeta = Record<string, never>>() {
  const [output, setOutput] = useState<EphemeralOutputData<TMeta> | null>(null);
  const [purgedFilename, setPurgedFilename] = useState<string | null>(null);
  const urlRef = useRef<string | null>(null);

  const revokeUrl = useCallback(() => {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      revokeUrl();
    };
  }, [revokeUrl]);

  const setEphemeralOutput = useCallback(
    (payload: { blob: Blob; filename: string; sha256: string; meta: TMeta }) => {
      revokeUrl();
      const url = URL.createObjectURL(payload.blob);
      urlRef.current = url;
      setPurgedFilename(null);
      setOutput({
        blob: payload.blob,
        url,
        filename: payload.filename,
        sha256: payload.sha256,
        meta: payload.meta,
      });
    },
    [revokeUrl]
  );

  const clearOutput = useCallback(
    (markPurgedName?: string) => {
      revokeUrl();
      setOutput(null);
      if (markPurgedName !== undefined) {
        setPurgedFilename(markPurgedName);
      }
    },
    [revokeUrl]
  );

  const downloadAndPurge = useCallback((onAfterPurge?: () => void) => {
    if (!output) return;

    // Capture the exact Object URL and filename to avoid race conditions if state changes
    const targetUrl = output.url;
    const downloadedName = output.filename;

    const link = document.createElement("a");
    link.href = targetUrl;
    link.download = downloadedName;
    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => {
      URL.revokeObjectURL(targetUrl);
      if (urlRef.current === targetUrl) {
        urlRef.current = null;
      }
      setOutput((current) => (current?.url === targetUrl ? null : current));
      setPurgedFilename(downloadedName);
      onAfterPurge?.();
    }, 300);
  }, [output]);

  const dismissPurged = useCallback(() => {
    setPurgedFilename(null);
  }, []);

  return {
    output,
    purgedFilename,
    setEphemeralOutput,
    clearOutput,
    downloadAndPurge,
    dismissPurged,
    setPurgedFilename,
  };
}
