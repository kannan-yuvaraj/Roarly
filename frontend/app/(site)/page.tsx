"use client";

import { engineReady, IN_BROWSER } from "@/lib/engine";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api, ApiError, DEMO_JOB_ID } from "@/lib/api";
import { BatchUpload } from "@/components/BatchUpload";
import { DropZone } from "@/components/DropZone";
import { HeroReader } from "@/components/HeroReader";
import { PaperStory } from "@/components/PaperStory";
import { GuessGame } from "@/components/play/GuessGame";
import { ReadingPace } from "@/components/ReadingPace";

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** A chosen file (or set of files), with the way to take it back. */
function LoadedFile({ name, detail, removeLabel, onRemove, disabled }: {
  name: string;
  detail: string;
  removeLabel: string;
  onRemove: () => void;
  disabled: boolean;
}) {
  return (
    <div className="rise flex items-center gap-4 border-l-4 border-success bg-surface-canvas px-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold text-text-primary" title={name}>{name}</span>
        <span className="block text-sm text-text-secondary">{detail}</span>
      </span>
      <button type="button" onClick={onRemove} disabled={disabled} aria-label={removeLabel} className="link min-h-10 shrink-0 text-sm disabled:opacity-50">
        Change
      </button>
    </div>
  );
}

const HEARD: { part: string; before: string; after: string }[] = [
  { part: "Headings", before: "Sound like any other line, so there is no way to skip ahead.", after: "“Heading level 2, Findings.” One key jumps to the next." },
  { part: "Pictures", before: "“Graphic.” That is all.", after: "A description you have checked, or silence if it is only decoration." },
  { part: "Tables", before: "Numbers in a row, with nothing to say what they belong to.", after: "“Low: 8, Mid: 10.” Each number with its column name." },
  { part: "Footnotes", before: "A stray number in the middle of a sentence.", after: "A link to the note, and a link back to your place." },
  { part: "Columns", before: "Two columns read straight across, half a sentence from each.", after: "One column, then the other." },
  { part: "Page numbers", before: "“Turn to page 343” leads nowhere.", after: "The same page numbers everyone else is using." },
];

export default function UploadPage() {
  const router = useRouter();
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [markdownFile, setMarkdownFile] = useState<File | null>(null);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const runRef = useRef<HTMLButtonElement>(null);

  const pickPdf = useCallback((files: File[]) => {
    const file = files[0];
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError(`“${file.name}” is not a PDF. Look for a file whose name ends in “.pdf”.`);
      return;
    }
    setError(files.length > 1 ? `Took “${file.name}”. To fix several at once, open “More ways to add a document”.` : null);
    setPdfFile(file);
    engineReady().catch(() => undefined); // a head start on the download; a failure shows at the top
    // The drop zone is about to disappear; keep the keyboard where the work is.
    requestAnimationFrame(() => runRef.current?.focus());
  }, []);

  // The whole window is a drop target: a PDF let go beside the sheet must not
  // make the browser open it and lose the page.
  const [dragging, setDragging] = useState(false);
  useEffect(() => {
    let depth = 0;
    const carriesFiles = (e: DragEvent) => !!e.dataTransfer?.types.includes("Files");
    const enter = (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      depth += 1;
      setDragging(true);
    };
    const leave = (e: DragEvent) => {
      if (!carriesFiles(e)) return;
      depth -= 1;
      if (depth <= 0) setDragging(false);
    };
    const over = (e: DragEvent) => carriesFiles(e) && e.preventDefault();
    const drop = (e: DragEvent) => {
      depth = 0;
      setDragging(false);
      // Already taken by one of the drop zones on the page.
      if (e.defaultPrevented || !carriesFiles(e)) return;
      e.preventDefault();
      const files = Array.from(e.dataTransfer!.files);
      if (files.length > 0 && !isProcessing) pickPdf(files);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
    };
  }, [isProcessing, pickPdf]);

  const pickMarkdown = useCallback((files: File[]) => {
    const file = files[0];
    if (!/\.mm?d$/i.test(file.name)) {
      setError(`“${file.name}” is not a Mathpix file. Choose one that ends in .md or .mmd.`);
      return;
    }
    setError(null);
    setMarkdownFile(file);
  }, []);

  const pickImages = useCallback((files: File[]) => {
    const pictures = files.filter((f) => /\.(png|jpe?g|gif|webp|svg|tiff?)$/i.test(f.name));
    const leftOut = files.filter((f) => !pictures.includes(f)).map((f) => `“${f.name}”`);
    setError(leftOut.length > 0 ? `Left out ${leftOut.join(", ")}, because it isn’t a picture Roarly can use.` : null);
    setImageFiles(pictures);
  }, []);

  async function handleRun() {
    if (!pdfFile) return;
    setIsProcessing(true);
    setError(null);
    try {
      const upload = await api.uploadDocument(
        pdfFile,
        markdownFile ?? undefined,
        markdownFile ? imageFiles : [],
        !markdownFile
      );
      router.push(`/documents/${upload.job_id}`);
    } catch (err) {
      setIsProcessing(false);
      setError(
        err instanceof ApiError
          ? `That didn't work. ${err.message}`
          : "Roarly isn't answering right now. Your file is still here, so you can try again in a moment."
      );
    }
  }

  return (
    <>
      <section className="on-brand relative -mt-px overflow-clip bg-brand text-brand-ink">
        <div className="mx-auto grid max-w-6xl items-start gap-x-12 gap-y-14 px-5 pb-10 pt-8 sm:px-8 lg:grid-cols-[1.12fr_1fr] lg:pb-16 lg:pt-10">
          <div className="relative z-10">
            <h1 className="display max-w-[15.5ch] text-[clamp(2.4rem,min(6.2vw,9.4vh),4.6rem)] leading-none">
              Turn a PDF into something everyone can read.
            </h1>
            <p className="mt-5 max-w-[46ch] text-lg leading-relaxed sm:text-xl">
              Plenty of people listen to documents instead of looking at them, and most PDFs come out as nonsense.
              Roarly sorts yours out and gives you a Word file back.
            </p>

            <div className="sheet mt-6 max-w-xl p-5 text-text-primary sm:p-6">
              <h2 className="sr-only">Choose your PDF</h2>
              {pdfFile ? (
                <>
                  <LoadedFile
                    name={pdfFile.name}
                    detail={`${formatBytes(pdfFile.size)}. Ready when you are.`}
                    removeLabel="Choose a different PDF"
                    onRemove={() => setPdfFile(null)}
                    disabled={isProcessing}
                  />
                  <button ref={runRef} type="button" onClick={handleRun} disabled={isProcessing} className="btn btn-primary mt-4 min-h-14 w-full text-lg">
                    {isProcessing ? (IN_BROWSER ? "Opening your PDF…" : "Sending your PDF…") : "Fix my document"}
                  </button>
                </>
              ) : (
                <DropZone accept="application/pdf,.pdf" onFiles={pickPdf} className="min-h-32 justify-center">
                  <span className="btn btn-primary min-h-14 px-8 text-lg">Choose your PDF</span>
                  <span className="text-text-secondary pointer-coarse:hidden">or drag it onto this sheet</span>
                </DropZone>
              )}

              <p className="mt-4 text-[0.9375rem] text-text-secondary">{IN_BROWSER
                  ? "No account needed, and your PDF never leaves your computer. Roarly works right here in your browser."
                  : "No account needed. Delete your file whenever you like, and it’s gone for good."}</p>

              {error && <p role="alert" className="rise mt-4 border-l-4 border-danger py-1 pl-4 font-semibold text-danger">{error}</p>}

              <details className="mt-2">
                <summary className="link inline-block cursor-pointer select-none py-1 text-[0.9375rem]">
                  More ways to add a document{markdownFile ? " (Mathpix files added)" : ""}
                </summary>
                <div className="mt-4 space-y-8">
                  <div>
                    <h3 className="font-bold">Several PDFs at once</h3>
                    <p className="mb-3 mt-1 text-[0.9375rem] text-text-secondary">
                      They wait in line and are fixed one after another. {IN_BROWSER ? "Keep this page open until they’re done, then find them under My documents." : "Once they’re all sent you can close this page: they’ll be under My documents."}
                    </p>
                    <BatchUpload />
                  </div>
                  <div>
                    <h3 className="font-bold">A PDF with its Mathpix files</h3>
                    <p className="mb-3 mt-1 text-[0.9375rem] text-text-secondary">
                      Only if you already use Mathpix, a paid service that reads maths. Choose your PDF above, then add
                      its text file and pictures here.
                    </p>
                    <div className="space-y-3">
                      {markdownFile ? (
                        <LoadedFile
                          name={markdownFile.name}
                          detail={formatBytes(markdownFile.size)}
                          removeLabel="Remove the Mathpix text file"
                          onRemove={() => setMarkdownFile(null)}
                          disabled={isProcessing}
                        />
                      ) : (
                        <DropZone accept=".md,.mmd" onFiles={pickMarkdown} disabled={isProcessing} className="py-3">
                          <span><span className="link">Add the text file</span> (.md or .mmd)</span>
                        </DropZone>
                      )}
                      {imageFiles.length > 0 ? (
                        <LoadedFile
                          name={`${imageFiles.length} picture${imageFiles.length === 1 ? "" : "s"}`}
                          detail={imageFiles.map((f) => f.name).join(", ").slice(0, 80)}
                          removeLabel="Remove the pictures"
                          onRemove={() => setImageFiles([])}
                          disabled={isProcessing}
                        />
                      ) : (
                        <DropZone accept="image/*" multiple onFiles={pickImages} disabled={isProcessing} className="py-3">
                          <span className="link">Add its pictures</span>
                        </DropZone>
                      )}
                    </div>
                  </div>
                </div>
              </details>
            </div>

            <p className="mt-5 text-lg">
              No PDF to hand?{" "}
              <Link href={`/documents/${DEMO_JOB_ID}`} className="font-bold underline decoration-2 underline-offset-4 hover:decoration-4">
                Try it with ours
              </Link>
              .
            </p>
          </div>

          <HeroReader hungry={dragging} />
        </div>
        <svg className="cut-edge relative z-20 -mb-0.5" viewBox="0 0 1200 50" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 50V31l167-9 143 12 231-25 188 17 129-13 164 20L1200 9v41z" />
        </svg>
      </section>

      <PaperStory />
      <ReadingPace />

      <section aria-labelledby="heard-heading" className="mx-auto grid max-w-6xl gap-x-16 gap-y-8 px-5 pb-8 pt-20 sm:px-8 lg:grid-cols-[1fr_1.35fr] lg:pt-28">
        <div>
          <h2 id="heard-heading" className="display text-3xl leading-tight sm:text-4xl">What it puts right</h2>
          <p className="mt-4 max-w-[36ch] text-lg text-text-secondary">
            Six things that often go wrong when a PDF is read aloud. Guess them by ear, or open one to see the difference.
          </p>
          <div className="mt-8">
            <GuessGame
              onReveal={(part) => {
                const row = document.querySelector<HTMLDetailsElement>(`[data-heard="${part}"]`);
                if (row) row.open = true;
              }}
            />
          </div>
        </div>
        <div>
          {HEARD.map((row) => (
            <details key={row.part} name="heard" data-heard={row.part} className="deal group border-b border-border first:border-t">
              <summary className="flex cursor-pointer list-none items-baseline justify-between gap-4 py-3.5 hover:text-accent">
                <span className="display text-2xl sm:text-[1.75rem]">{row.part}</span>
                <span aria-hidden="true" className="text-2xl leading-none group-open:rotate-45">+</span>
              </summary>
              <dl className="grid gap-x-8 gap-y-4 pb-6 pt-1 text-lg sm:grid-cols-2">
                <div>
                  <dt className="text-sm font-bold text-text-secondary">Before</dt>
                  <dd>{row.before}</dd>
                </div>
                <div>
                  <dt className="text-sm font-bold text-text-secondary">After Roarly</dt>
                  <dd>{row.after}</dd>
                </div>
              </dl>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
