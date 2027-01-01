"use client";

import { useRef, useState } from "react";
import { AlertTriangle, UploadCloud } from "lucide-react";

interface FileDropzoneProps {
  accept: string;
  multiple?: boolean;
  title: string;
  subtitle: string;
  error?: string | null;
  onFilesSelected: (files: File[]) => void;
}

export function FileDropzone({
  accept,
  multiple = false,
  title,
  subtitle,
  error,
  onFilesSelected,
}: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    onFilesSelected(Array.from(fileList));
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors focus:outline-none focus:ring-2 focus:ring-accent/50 ${
          dragging
            ? "border-accent bg-accent-soft"
            : "border-border-subtle bg-surface hover:border-accent/50 hover:bg-surface-elevated"
        }`}
      >
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-accent/30 bg-accent-soft text-accent">
          <UploadCloud className="h-6 w-6" />
        </div>
        <p className="text-sm font-semibold text-foreground">{title}</p>
        <p className="mt-1 text-xs text-muted">{subtitle}</p>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-danger/35 bg-danger-soft p-3.5 text-sm"
        >
          <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-danger" />
          <p className="font-medium text-danger">{error}</p>
        </div>
      )}
    </div>
  );
}
