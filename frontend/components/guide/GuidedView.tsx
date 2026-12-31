"use client";

import { flyPlane } from "@/lib/play";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { api, DEMO_JOB_ID, type JobSummary } from "@/lib/api";
import { LionMark } from "@/components/brand/Logo";
import { LivelyLion } from "@/components/play/LivelyLion";
import { Loading } from "@/components/motion";
import { ThemeToggle } from "@/components/ThemeToggle";
import { WordProof } from "@/components/WordProof";
import { QuestionCard } from "@/components/guide/QuestionCard";
import { useArrowKeyTabs } from "@/lib/hooks/useArrowKeyTabs";
import { openPoints } from "@/lib/plainWords";
import { buildQuestions, type Question } from "@/lib/questions";
import { readinessState } from "@/lib/readinessState";
import { selectCorrections, selectImages, selectTables, useDocumentData } from "@/lib/store/DocumentDataContext";
import { usePdfViewport } from "@/lib/store/PdfViewportContext";

export type GuideStep = "questions" | "listen" | "download";
const STEPS: readonly GuideStep[] = ["questions", "listen", "download"];

interface Props {
  job: JobSummary;
  jobId: string;
  /** Null until the visitor picks one: then the first step with something to do. */
  step: GuideStep | null;
  onStep: (step: GuideStep) => void;
  onOpenTools: (view?: string) => void;
  search: ReactNode;
  /** The original page, shown beside each question. */
  page: ReactNode;
  /** The finished document, with the listening controls under it. */
  listen: ReactNode;
}

/** A finished document for someone who has never done this before: answer what
 *  Roarly could not decide, hear the result, take it home. Everything else is
 *  in the full workspace, one button away. */
export function GuidedView({ job, jobId, step, onStep, onOpenTools, search, page, listen }: Props) {
  const state = useDocumentData();
  const { jumpToObject } = usePdfViewport();
  const [later, setLater] = useState<string[]>([]);
  const [showPage, setShowPage] = useState(false);

  const questions = useMemo(() => buildQuestions(state.metadata, selectImages(state), selectCorrections(state), selectTables(state)), [state]);
  const current = questions.find((q) => !later.includes(q.id)) ?? null;
  const loading = state.metadata === null && state.loadErrors.length === 0;
  const active = step ?? (questions.length > 0 ? "questions" : "download");
  const { tablistRef, getTabProps } = useArrowKeyTabs({ ids: STEPS, active, onChange: onStep });

  // Turn the page beside the question to the place it is about.
  const place = current?.kind === "picture" ? current.image : current?.kind === "fix" ? current.correction : current?.kind === "table" ? current.table : null;
  // Some suggestions name their page only in the sentence ("Page 17 has a line…").
  const spokenPage = current?.kind === "fix" ? current.correction.problem.match(/\bpage (\d+)/i)?.[1] : undefined;
  const placePage = place?.page_number ?? Number(spokenPage ?? 1);
  const placeBox = place && "bbox" in place ? place.bbox : null;
  useEffect(() => {
    if (current && active === "questions") jumpToObject(placePage, placeBox);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per question, not per re-render
  }, [current?.id, active]);

  const label: Record<GuideStep, string> = { questions: "Answer", listen: "Listen", download: "Download" };

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface-canvas text-text-primary">
      <header className="on-brand shrink-0 bg-brand text-brand-ink">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 pt-2.5 sm:px-6">
          <Link href="/documents" className="flex min-h-11 items-center gap-2 font-semibold underline-offset-4 hover:underline">
            <LionMark className="h-9 w-9" />
            <span className="max-sm:sr-only">My documents</span>
          </Link>
          <span title={job.filename} className="min-w-0 flex-1 truncate text-lg font-bold max-sm:text-base">
            {jobId === DEMO_JOB_ID ? "Our sample document" : job.filename}
          </span>
          {search}
          <button type="button" onClick={() => onOpenTools()} className="btn btn-quiet border-brand-ink! text-brand-ink!">
            All tools
          </button>
          <ThemeToggle className="border-transparent text-brand-ink hover:border-brand-ink max-sm:hidden" />
        </div>
        <div role="tablist" aria-label="Steps" ref={tablistRef as React.RefObject<HTMLDivElement>} className="flex gap-1 px-3 pt-3 sm:px-5">
          {STEPS.map((id, i) => (
            <button
              key={id}
              type="button"
              id={`step-${id}`}
              aria-controls="step-panel"
              {...getTabProps(id)}
              className="flex min-h-13 items-center gap-2.5 px-4 text-lg font-bold aria-selected:bg-surface-canvas aria-selected:text-text-primary not-aria-selected:hover:underline max-sm:flex-1 max-sm:justify-center max-sm:px-2 max-sm:text-base"
              style={active === id ? { clipPath: "polygon(0 0.3rem, 62% 0, 100% 0.22rem, 100% 100%, 0 100%)" } : undefined}
            >
              <span aria-hidden="true" className="display text-2xl leading-none max-sm:hidden">{i + 1}</span>
              {label[id]}
              {id === "questions" && questions.length > 0 && (
                <span className="text-base font-semibold">
                  <span aria-hidden="true">({questions.length})</span>
                  <span className="sr-only">, {questions.length} left</span>
                </span>
              )}
            </button>
          ))}
        </div>
      </header>

      <div role="tabpanel" id="step-panel" aria-labelledby={`step-${active}`} className="flex min-h-0 flex-1 flex-col">
        {loading ? (
          <div className="grid flex-1 place-items-center"><Loading>Opening your document…</Loading></div>
        ) : active === "questions" ? (
          <div className="grid min-h-0 flex-1 max-lg:overflow-y-auto lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <div className="px-5 py-8 sm:px-10 lg:overflow-y-auto lg:py-12">
              <div className="mx-auto max-w-2xl">
                {jobId === DEMO_JOB_ID && (
                  <p className="mb-8 border-l-4 border-accent pl-4 text-lg">
                    This is our sample, so look around as much as you like. Answers aren&apos;t saved here.
                  </p>
                )}
                {current ? (
                  <>
                    <p role="status" className="mb-4 text-text-secondary">
                      {questions.length === 1 ? "Last question." : `${questions.length} questions to go.`} Take them in any order, or skip to the end.
                    </p>
                    <div key={current.id} className="card-in sheet -mx-2 px-6 py-8 sm:px-9 sm:py-10">
                      <QuestionCard question={current} jobId={jobId} aiStatus={state.aiStatus} onLater={() => setLater((ids) => [...ids, current.id])} onOpenTools={onOpenTools} />
                    </div>
                  </>
                ) : (
                  <div role="status" className="view-in">
                    <h2 className="display text-4xl leading-tight">
                      {questions.length > 0 ? "That’s everything for now." : "Nothing left to ask."}
                    </h2>
                    <p className="mt-4 max-w-[46ch] text-xl text-text-secondary">
                      {questions.length > 0
                        ? `You put ${questions.length} ${questions.length === 1 ? "question" : "questions"} aside. They’ll keep.`
                        : "Have a listen to how it turned out, or go straight to your Word file."}
                    </p>
                    <div className="mt-8 flex flex-wrap gap-3">
                      <button type="button" onClick={() => onStep("listen")} className="btn btn-primary min-h-13 px-7 text-lg">Listen to it</button>
                      {questions.length > 0 ? (
                        <button type="button" onClick={() => setLater([])} className="btn btn-quiet min-h-13">Go back to them</button>
                      ) : (
                        <button type="button" onClick={() => onStep("download")} className="btn btn-quiet min-h-13">Go to download</button>
                      )}
                    </div>
                  </div>
                )}
                <button type="button" onClick={() => setShowPage(!showPage)} aria-expanded={showPage} className="link mt-6 min-h-11 lg:hidden">
                  {showPage ? "Hide the page" : "Show me the page"}
                </button>
              </div>
            </div>
            <section aria-label="The original page" className={`min-h-0 border-border lg:border-l ${showPage ? "max-lg:h-[80vh]" : "max-lg:hidden"}`}>
              {page}
            </section>
          </div>
        ) : active === "listen" ? (
          listen
        ) : (
          <DownloadStep job={job} jobId={jobId} questions={questions} onStep={onStep} onOpenTools={onOpenTools} />
        )}
      </div>
    </div>
  );
}

// Categories already covered by an open question are not listed a second time.
const ASKED_AS: Record<string, Question["kind"]> = { Language: "language", Metadata: "title", Images: "picture", Tables: "table", Review: "fix" };

function DownloadStep({ job, jobId, questions, onStep, onOpenTools }: Pick<Props, "job" | "jobId" | "onStep" | "onOpenTools"> & { questions: Question[] }) {
  const openQuestions = questions.length;
  const state = useDocumentData();
  const verdict = readinessState(state.accessibilityReport, state.loadErrors.includes("accessibility report"));
  const points = openPoints(state.accessibilityReport).filter((p) => !questions.some((q) => q.kind === ASKED_AS[p.category]));
  const ready = verdict.label === "Export Ready";
  const stale = (version: number | null) => version !== null && version !== job.document_version;

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-10 px-5 py-10 sm:px-10 lg:grid-cols-[1.35fr_1fr] lg:py-16">
        <div>
          <h2 className="display max-w-[14ch] text-4xl leading-[1.05] sm:text-5xl">
            {!job.docx_available ? "There is no Word file yet." : ready ? "It’s ready. Off you go." : "You can take it now, or make it better first."}
          </h2>
          <p className="mt-4 max-w-[48ch] text-xl text-text-secondary">
            {!job.docx_available
              ? "Roarly couldn’t make one from this PDF. All tools shows what it did manage to read."
              : ready
                ? "Every check Roarly can do has passed. For something important, listen to it once yourself."
                : "Your Word file works as it is. The list shows where a listener could still get stuck."}
          </p>
          {job.docx_available && (
            <a href={api.downloadUrl(jobId, "docx")} download onClick={(e) => flyPlane(e.currentTarget)} className="btn btn-primary mt-8 min-h-15 px-9 text-xl">
              Download for Word
            </a>
          )}
          {stale(job.docx_generated_at_version) && (
            <p className="mt-3 text-text-secondary">Your latest answers go in when you download.</p>
          )}
          {job.docx_available && (
            <div className="mt-10 border-t border-border pt-7">
              <WordProof jobId={jobId} version={job.document_version} />
            </div>
          )}
          <details className="mt-6 border-t border-border pt-4">
            <summary className="link inline-flex min-h-11 cursor-pointer items-center">Other kinds of file</summary>
            <ul className="mt-2 max-w-[56ch] divide-y divide-border border-y border-border">
              {job.docx_available && (
                <li className="py-4">
                  <a href={api.downloadUrl(jobId, "epub")} download className="link">An e-book</a>
                  <p className="text-text-secondary">For phones, tablets and e-readers. Keeps the headings, notes and the printed page numbers. (EPUB)</p>
                </li>
              )}
              {job.pdf_available && (
                <li className="py-4">
                  <a href={api.downloadUrl(jobId, "pdf")} download className="link">An accessible PDF</a>
                  <p className="text-text-secondary">For people who ask for a PDF. Built to the PDF/UA standard.</p>
                </li>
              )}
              <li className="py-4">
                <Link href={`/documents/${jobId}/report`} className="link">A report you can print</Link>
                <p className="text-text-secondary">What was checked, who decided what, and what is still open.</p>
              </li>
              {job.markdown_available && (
                <li className="py-4">
                  <a href={api.downloadUrl(jobId, "markdown")} download className="link">Plain text with formatting marks</a>
                  <p className="text-text-secondary">A Markdown file, for websites and editors that use it.</p>
                </li>
              )}
              {job.report_available && (
                <li className="py-4">
                  <a href={api.downloadUrl(jobId, "report")} download className="link">The raw check results</a>
                  <p className="text-text-secondary">A JSON file for software, not for reading.</p>
                </li>
              )}
              <li className="py-4">
                <button type="button" onClick={() => onOpenTools("export-center")} className="link">The full sign-off page</button>
                <p className="text-text-secondary">Both checklists line by line, and a place to bring back a file you finished in Word.</p>
              </li>
            </ul>
          </details>
        </div>

        {ready ? (
          <LivelyLion className="mx-auto w-full max-w-xs self-start lg:mt-4" />
        ) : (
          <section aria-labelledby="open-points" className="sheet self-start px-7 py-8">
            <h3 id="open-points" className="display text-2xl">Still worth a look</h3>
            {points.length === 0 && openQuestions === 0 && <p className="mt-3 text-text-secondary">{verdict.label === "Validating" ? "Checking your document…" : "Roarly couldn’t check this document just now."}</p>}
            <ul className="mt-3 divide-y divide-border">
              {openQuestions > 0 && (
                <li className="py-4">
                  <p>{openQuestions === 1 ? "One question is waiting for you." : `${openQuestions} questions are waiting for you.`}</p>
                  <button type="button" onClick={() => onStep("questions")} className="link mt-1 min-h-10">Answer {openQuestions === 1 ? "it" : "them"}</button>
                </li>
              )}
              {points.map((point) => (
                <li key={point.category} className="py-4">
                  <p>{point.sentence}</p>
                  <button type="button" onClick={() => onOpenTools(point.tool)} className="link mt-1 min-h-10">
                    Fix this<span className="sr-only">: {point.category}</span>
                  </button>
                  <details className="text-sm text-text-secondary">
                    <summary className="cursor-pointer py-1 underline underline-offset-2">Details</summary>
                    <ul className="list-disc space-y-1 py-1 pl-5">
                      {point.details.map((detail, i) => <li key={i} className="[overflow-wrap:anywhere]">{detail}</li>)}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
