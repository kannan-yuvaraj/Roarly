"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  api,
  type AccessibilityReport,
  type ChecklistReport,
  type CorrectionItem,
  type JobSummary,
  type MetadataItem,
} from "@/lib/api";
import { isPending } from "@/lib/correctionFilters";
import { LionMark, Wordmark } from "@/components/brand/Logo";
import { Loading } from "@/components/motion";
import { WordProof } from "@/components/WordProof";
import { ThemeToggle } from "@/components/ThemeToggle";

// The page that leaves with the document: what was checked, what a person
// decided, and what is still open. Every figure is read from the same reports
// the workspace shows; a part that could not be loaded says so instead of
// looking clean.

interface ReportData {
  job: JobSummary;
  accessibility: AccessibilityReport | null;
  checklist: ChecklistReport | null;
  corrections: CorrectionItem[] | null;
  metadata: MetadataItem | null;
}

const H2 = "display text-2xl";

function useReport(jobId: string) {
  const [data, setData] = useState<ReportData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const optional = <T,>(promise: Promise<T>) => promise.catch(() => null);
    Promise.all([
      api.getDocument(jobId),
      optional(api.getAccessibilityReport(jobId)),
      optional(api.getChecklist(jobId)),
      optional(api.getCorrections(jobId).then((r) => r.corrections)),
      optional(api.getMetadata(jobId)),
    ]).then(
      ([job, accessibility, checklist, corrections, metadata]) =>
        !cancelled && setData({ job, accessibility, checklist, corrections, metadata }),
      () => !cancelled && setError("This report can't be opened. The document may have been deleted, or the processing service may be offline.")
    );
    return () => {
      cancelled = true;
    };
  }, [jobId]);

  return { data, error };
}

function Unavailable({ what }: { what: string }) {
  return <p className="mt-3 font-semibold text-warning">{what} could not be loaded, so this section is missing. Reload the page to try again.</p>;
}

export function HandoverReport({ jobId }: { jobId: string }) {
  const { data, error } = useReport(jobId);

  useEffect(() => {
    if (data) document.title = `Report: ${data.job.filename} · Roarly`;
  }, [data]);

  if (error) {
    return (
      <main id="main-content" className="grid min-h-dvh place-items-center p-6">
        <div className="max-w-md space-y-5 text-center">
          <LionMark className="mx-auto h-14 w-14" />
          <p role="alert" className="text-lg font-bold">{error}</p>
          <Link href="/documents" className="btn btn-primary">Go to my documents</Link>
        </div>
      </main>
    );
  }
  if (!data) {
    return (
      <main id="main-content" className="grid min-h-dvh place-items-center">
        <Loading>Preparing the report…</Loading>
      </main>
    );
  }

  const { job, accessibility, checklist, corrections, metadata } = data;
  const by = (...statuses: string[]) => corrections?.filter((c) => statuses.includes(c.status)).length ?? 0;
  const decided: [string, number][] = [
    ["Done by Roarly", by("auto_applied")],
    ["Suggestions a person agreed with", by("accepted")],
    ["Suggestions a person reworded", by("edited")],
    ["Suggestions a person refused", by("rejected")],
    ["Set aside", by("ignored")],
    ["Still waiting for an answer", corrections?.filter(isPending).length ?? 0],
  ];
  const open = accessibility?.evaluations.filter((e) => e.outcome === "fail" || e.outcome === "manual_review_required") ?? [];
  const toCheck = checklist?.results.filter((r) => r.status === "fail" || r.status === "warn" || r.status === "manual") ?? [];
  const ready = accessibility?.export_ready;

  return (
    <>
      <header className="no-print sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-border bg-surface-panel px-4 py-2.5">
        <Link href="/documents" aria-label="Roarly, all documents" className="flex items-center gap-2 rounded-lg"><Wordmark /></Link>
        <Link href={`/documents/${jobId}`} className="btn btn-quiet ml-auto">Back to the document</Link>
        <button type="button" onClick={() => window.print()} className="btn btn-primary">Print or save as PDF</button>
        <ThemeToggle />
      </header>

      <main id="main-content" className="view-in mx-auto w-full max-w-4xl px-5 py-12 sm:px-8 print:max-w-none print:p-0">
        <p className="font-semibold text-text-secondary">Accessibility report</p>
        <h1 className="mt-1 break-words display text-4xl leading-tight sm:text-5xl">
          {metadata?.title || job.filename}
        </h1>
        <dl className="mt-6 grid gap-x-8 gap-y-2 sm:grid-cols-[auto_1fr]">
          {[
            ["File", job.filename],
            ["Pages", job.page_count ?? "Not recorded"],
            ["Language", metadata?.language || "Not set"],
            ["Author", metadata?.author || "Not set"],
            ["Processed", job.completed_at ? new Date(job.completed_at).toLocaleString() : "Not finished"],
            ["Document version", job.document_version ?? "Not recorded"],
            ["Report created", new Date().toLocaleString()],
          ].map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="font-bold">{term}</dt>
              <dd className="break-words text-text-secondary">{value}</dd>
            </div>
          ))}
        </dl>

        <section aria-labelledby="verdict" className="mt-10">
          <h2 id="verdict" className={H2}>Result</h2>
          {accessibility ? (
            <>
              <p className={`mt-3 border-l-4 border-current p-5 text-lg font-bold ${ready ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
                {ready ? "Ready to use." : "Not ready yet."} It scores {Math.round(accessibility.overall_score * 100)}%,{" "}
                {accessibility.max_points - accessibility.points_lost} of {accessibility.max_points} points.
              </p>
              <div className="overflow-x-auto">
                <table className="mt-5 w-full text-left">
                  <caption className="sr-only">Score for each part</caption>
                  <thead>
                    <tr className="border-b-2 border-text-primary text-sm">
                      <th scope="col" className="py-2 pr-4">Part</th>
                      <th scope="col" className="py-2 pr-4">Score</th>
                      <th scope="col" className="py-2">Needs a person</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accessibility.categories.map((c) => (
                      <tr key={c.category} className="border-b border-border">
                        <th scope="row" className="py-2 pr-4 font-semibold">{c.category}</th>
                        <td className="py-2 pr-4 tabular-nums">{Math.round(c.score * 100)}%</td>
                        <td className="py-2 tabular-nums">{c.manual_review_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <Unavailable what="The accessibility result" />
          )}
        </section>

        {job.docx_available && (
          <section aria-label="The words" className="mt-10">
            <WordProof jobId={jobId} version={job.document_version} headingLevel="h2" />
          </section>
        )}

        <section aria-labelledby="decisions" className="mt-10">
          <h2 id="decisions" className={H2}>Who decided what</h2>
          {corrections ? (
            <dl className="mt-3 divide-y divide-border border-y border-border">
              {decided.map(([label, n]) => (
                <div key={label} className="flex justify-between gap-4 py-2">
                  <dt>{label}</dt>
                  <dd className="font-bold tabular-nums">{n}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <Unavailable what="The review decisions" />
          )}
        </section>

        <section aria-labelledby="open-items" className="mt-10">
          <h2 id="open-items" className={H2}>Still open</h2>
          {accessibility && (open.length === 0 ? (
            <p className="mt-3 text-success">Nothing left to do.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border border-y border-border">
              {open.map((e, i) => (
                <li key={`${e.rule_id}-${e.object_id ?? i}`} className="py-3">
                  <p>{e.message}</p>
                  <p className="text-sm text-text-secondary">
                    {e.outcome === "fail" ? "Needs fixing" : "Needs a person"} ({e.rule_id})
                    {e.page_number !== null && `, page ${e.page_number}`}
                  </p>
                </li>
              ))}
            </ul>
          ))}
          {!accessibility && <Unavailable what="What is still open" />}
        </section>

        <section aria-labelledby="checklist-summary" className="mt-10">
          <h2 id="checklist-summary" className={H2}>The checklist</h2>
          {checklist ? (
            <>
              <p className="mt-3">
                {checklist.summary.pass} fine, {checklist.summary.fail} to fix, {checklist.summary.warn} to check,{" "}
                {checklist.summary.manual} for a person, {checklist.summary.not_applicable} not needed here.
              </p>
              {toCheck.length > 0 && (
                <ul className="mt-3 divide-y divide-border border-y border-border">
                  {toCheck.map((item) => (
                    <li key={item.item_id} className="py-3">
                      <p>{item.requirement}</p>
                      <p className="break-words text-sm text-text-secondary">
                        {item.status === "fail" ? "Needs fixing" : item.status === "warn" ? "To check" : "For a person"}
                        {item.evidence && `. ${item.evidence}`}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <Unavailable what="The checklist" />
          )}
        </section>

        <p className="mt-10 border-t border-border pt-5 text-sm text-text-secondary">
          Automatic checks and people’s answers, as recorded by Roarly. This is a working record, not a certification of
          conformance with WCAG or PDF/UA; try it with a screen reader before relying on it.
        </p>
      </main>
    </>
  );
}
