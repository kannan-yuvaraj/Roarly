"use client";

import { useCallback, useId, useState } from "react";

// The generic file drop zone, shared by the upload form and the batch
// uploader. The zone leans in while a file is held over it.
interface DropZoneProps {
  accept: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
  children: React.ReactNode;
  className?: string;
}

export function DropZone({ accept, multiple, disabled, onFiles, children, className = "" }: DropZoneProps) {
  const [dragging, setDragging] = useState(false);
  const inputId = useId();

  const pick = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      onFiles(Array.from(files));
    },
    [onFiles]
  );

  return (
    <label
      htmlFor={inputId}
      onDragOver={(e) => { e.preventDefault(); if (!disabled) setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); if (!disabled) pick(e.dataTransfer.files); }}
      className={`flex cursor-pointer flex-col items-center gap-2 border-2 border-dashed p-5 text-center transition-[rotate,background-color,border-color] duration-300 ease-[var(--ease-out)] focus-within:ring-3 focus-within:ring-accent ${
        dragging ? "rotate-[-0.8deg] border-solid border-accent bg-surface-elevated" : "border-border-strong bg-surface-canvas hover:border-accent hover:bg-hover-row"
      } ${disabled ? "pointer-events-none opacity-60" : ""} ${className}`}
    >
      {children}
      <input
        id={inputId}
        type="file"
        accept={accept}
        multiple={multiple}
        className="sr-only"
        disabled={disabled}
        onChange={(e) => {
          pick(e.target.files);
          // Choosing the same file again after removing it must still count.
          e.target.value = "";
        }}
      />
    </label>
  );
}
