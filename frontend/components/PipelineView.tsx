import { IN_BROWSER } from "@/lib/engine";
import type { JobStatus } from "@/lib/api";
import { LionMark } from "@/components/brand/Logo";

// The pipeline's own stages, in order (src/pipeline/phase1_pipeline.py). The
// backend reports each one as it finishes, so what this shows is what happened.
const STAGES = [
  { id: "parse_pdf", label: "Opening the PDF" },
  { id: "extract_text", label: IN_BROWSER ? "Reading the words" : "Reading the words, scans included" },
  { id: "detect_structure", label: "Working out columns and footnotes" },
  { id: "extract_images", label: "Looking at the pictures" },
  { id: "detect_headings", label: "Finding the headings" },
  { id: "generate_markdown", label: "Putting it in order" },
  { id: "generate_docx", label: "Writing your Word file" },
  { id: "run_validation", label: "Checking its own work" },
];

interface Props {
  status: JobStatus;
  /** The last stage the backend finished, or null when none has. */
  lastStage?: string | null;
}

export function PipelineView({ status, lastStage }: Props) {
  const done = status === "complete" ? STAGES.length : STAGES.findIndex((s) => s.id === lastStage) + 1;

  return (
    <ol className="space-y-1" aria-label="What Roarly is doing">
      {STAGES.map((stage, i) => {
        const state =
          i < done ? "done" : i > done || status === "queued" ? "waiting" : status === "failed" ? "failed" : "active";
        return (
          <li key={stage.id} className="flex min-h-9 items-center gap-3" aria-current={state === "active" ? "step" : undefined}>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center" aria-hidden="true">
              {state === "active" ? (
                <LionMark speaking className="h-6 w-6" />
              ) : state === "done" ? (
                <svg className="h-5 w-5 text-success" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path className="draw" pathLength={1} d="M3 8l3.5 3.5 6.5-7" />
                </svg>
              ) : state === "failed" ? (
                <svg className="h-5 w-5 text-danger" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              ) : (
                <span className="h-2 w-2 rounded-full bg-border-strong" />
              )}
            </span>
            <span
              className={`text-[0.9375rem] ${
                state === "active" ? "font-bold text-text-primary" : state === "failed" ? "font-bold text-danger" : state === "done" ? "text-text-primary" : "text-text-secondary"
              }`}
            >
              {stage.label}
              <span className="sr-only">
                {state === "done" ? ", done" : state === "active" ? ", in progress" : state === "failed" ? ", failed" : ", not started"}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
