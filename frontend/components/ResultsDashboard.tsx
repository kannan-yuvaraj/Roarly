"use client";

import type { FootnoteItem, ImageItem, JobSummary, PageOcrInfo, TableItem, ValidationIssue } from "@/lib/api";
import { ruleWords } from "@/lib/plainWords";
import { ChecklistAuditPanel } from "@/components/ChecklistAuditPanel";

// ─── VERIFIED section ─────────────────────────────────────────────────────────

interface VerifiedMetric {
  label: string;
  value: string | number;
  available: boolean;
}

function VerifiedSection({ job, pages, tables }: { job: JobSummary; pages: PageOcrInfo[]; tables: TableItem[] }) {
  const directPages = pages.filter((p) => p.extraction_method === "direct_text_extraction").length;
  const ocrPages = pages.filter((p) => p.extraction_method && p.extraction_method !== "direct_text_extraction").length;
  const pagesWithLabel = pages.filter((p) => p.printed_label !== null).length;

  const metrics: VerifiedMetric[] = [
    {
      label: "Pages",
      value: job.page_count ?? "—",
      available: job.page_count !== null,
    },
    {
      label: "Ordinary pages",
      value: pages.length > 0 ? directPages : "—",
      available: pages.length > 0,
    },
    {
      label: "Scanned pages",
      value: pages.length > 0 ? ocrPages : "—",
      available: pages.length > 0,
    },
    {
      label: "Headings",
      value: job.heading_count ?? "—",
      available: job.heading_count !== null,
    },
    {
      label: "Pictures",
      value: job.image_count ?? "—",
      available: job.image_count !== null,
    },
    {
      label: "Footnotes",
      value: job.footnote_count ?? "—",
      available: job.footnote_count !== null,
    },
    {
      label: "Tables",
      value: tables.length,
      available: true,
    },
    {
      label: "Pages with a printed number",
      value: pages.length > 0 ? `${pagesWithLabel} of ${pages.length}` : "—",
      available: pages.length > 0 && pagesWithLabel > 0,
    },
  ];

  return (
    <section aria-labelledby="verified-heading">
      <div className="flex items-center gap-2 mb-3">
        <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-success text-accent-contrast" aria-hidden="true">
          <svg className="h-3 w-3" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 6l3 3 5-5" />
          </svg>
        </span>
        <h2 id="verified-heading" className="text-sm font-bold text-text-primary">
          What’s in it
        </h2>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {metrics.map((m) => (
          <div
            key={m.label}
            className={`rounded-lg border p-3 ${
              m.available ? "border-success/30 bg-success/10" : "border-border bg-surface-panel"
            }`}
          >
            <dt className={`text-xs ${m.available ? "text-success" : "text-text-secondary"}`}>{m.label}</dt>
            <dd
              className={`mt-1 text-xl font-bold tabular-nums ${
                m.available ? "text-success" : "text-text-secondary"
              }`}
            >
              {m.available ? m.value : <span className="text-xs font-normal italic">{m.value}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

// ─── AUTOMATIC REPAIRS section ────────────────────────────────────────────────

interface RepairItem {
  label: string;
  value: string;
  available: boolean;
}

function AutomaticRepairsSection({
  job,
  images,
  pages,
}: {
  job: JobSummary;
  footnotes: FootnoteItem[];
  images: ImageItem[];
  pages: PageOcrInfo[];
}) {
  const successfulImages = images.filter((img) => !img.extraction_failed).length;
  const pagesWithLabel = pages.filter((p) => p.printed_label !== null).length;

  const repairs: RepairItem[] = [
    {
      label: "Footnotes you can jump to",
      value:
        job.footnote_count === null
          ? "Not available"
          : job.footnote_count === 0
          ? "None found"
          : `${job.footnote_count} footnote${job.footnote_count === 1 ? "" : "s"}`,
      available: job.footnote_count !== null && job.footnote_count > 0,
    },
    {
      label: "Headings you can jump to",
      value:
        job.heading_count === null
          ? "Not available"
          : job.heading_count === 0
          ? "None found"
          : `${job.heading_count} heading${job.heading_count === 1 ? "" : "s"}`,
      available: job.heading_count !== null && job.heading_count > 0,
    },
    {
      label: "Pictures kept",
      value:
        images.length === 0
          ? "None found"
          : `${successfulImages} of ${images.length} figure${images.length === 1 ? "" : "s"}`,
      available: successfulImages > 0,
    },
    {
      label: "Styles and details added",
      value: job.docx_available ? "Fonts, styles and document details" : "Not available",
      available: job.docx_available,
    },
    {
      label: "Title page tidied",
      value: job.has_front_matter ? "Title and authors found" : "None found",
      available: job.has_front_matter,
    },
    {
      label: "Printed page numbers kept",
      value: pagesWithLabel > 0
        ? `${pagesWithLabel} page${pagesWithLabel === 1 ? "" : "s"} with their number kept`
        : "None found",
      available: pagesWithLabel > 0,
    },
  ];

  const activeRepairs = repairs.filter((r) => r.available);
  const unavailableRepairs = repairs.filter((r) => !r.available);

  return (
    <section aria-labelledby="repairs-heading">
      <div className="flex items-center gap-2 mb-3">
        <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-accent text-accent-contrast" aria-hidden="true">
          <svg className="h-3 w-3" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
            <path d="M9 2L3 8l2 2 6-6-2-2zm-5 7l-1.5 1.5L1 9l1-1 2 1z" />
          </svg>
        </span>
        <h2 id="repairs-heading" className="text-sm font-bold text-text-primary">
          What Roarly did for you
        </h2>
      </div>

      {activeRepairs.length === 0 && unavailableRepairs.length === repairs.length ? (
        <p className="text-sm text-text-secondary">Nothing needed doing by itself.</p>
      ) : (
        <div className="rounded-lg border border-border bg-surface-elevated divide-y divide-border">
          {activeRepairs.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-4 px-4 py-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-sm bg-accent/10" aria-hidden="true">
                  <svg className="h-2.5 w-2.5 text-accent" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1.5 5l2.5 2.5 4.5-4.5" />
                  </svg>
                </span>
                <span className="text-sm text-text-primary">{r.label}</span>
              </div>
              <span className="text-xs text-accent font-medium shrink-0">{r.value}</span>
            </div>
          ))}
          {unavailableRepairs.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-4 px-4 py-2.5">
              <span className="text-sm text-text-secondary">{r.label}</span>
              <span className="text-xs text-text-secondary italic shrink-0">Not available</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ─── MANUAL REVIEW section ────────────────────────────────────────────────────

function ManualReviewSection({
  issues,
  images,
}: {
  issues: ValidationIssue[];
  images: ImageItem[];
}) {
  const reviewIssues = issues.filter((i) => i.severity === "error" || i.severity === "warning");
  const missingAltText = images.filter(
    (img) => !img.extraction_failed && img.figure && img.figure.alt_text === null
  );

  const hasItems = reviewIssues.length > 0 || missingAltText.length > 0;
  // One line per kind of problem; each occurrence is listed underneath.
  const groups = new Map<string, { page: number | null; message: string; todo: string | null }[]>();
  const add = (sentence: string, item: { page: number | null; message: string; todo: string | null }) =>
    groups.set(sentence, [...(groups.get(sentence) ?? []), item]);
  for (const img of missingAltText)
    add("A picture still needs a description.", {
      page: img.page_number,
      message: `No description for the picture on page ${img.page_number}.`,
      todo: "Describe it under Pictures, or say it is just decoration.",
    });
  for (const issue of [...reviewIssues].sort((a, b) => Number(b.severity === "error") - Number(a.severity === "error")))
    add(ruleWords(issue.rule_id) ?? issue.message, { page: issue.page_number, message: issue.message, todo: issue.suggested_action });

  return (
    <section aria-labelledby="review-heading">
      <div className="flex items-center gap-2 mb-3">
        <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-warning text-accent-contrast" aria-hidden="true">
          <svg className="h-3 w-3" viewBox="0 0 12 12" fill="currentColor">
            <path d="M6 1L1 11h10L6 1zm0 3v3m0 2v1" stroke="currentColor" strokeWidth="1" fill="none" strokeLinecap="round" />
          </svg>
        </span>
        <h2 id="review-heading" className="text-sm font-bold text-text-primary">
          What needs a person
          {hasItems && (
            <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-sm bg-warning/10 px-1.5 text-xs font-semibold text-warning">
              {reviewIssues.length + missingAltText.length}
            </span>
          )}
        </h2>
      </div>

      {!hasItems ? (
        <div className="rounded-lg border border-success/30 bg-success/10 px-4 py-3">
          <p className="text-sm text-success font-medium">Nothing is waiting for you.</p>
        </div>
      ) : (
        <ul className="space-y-2" aria-label="What needs a person">
          {[...groups].map(([sentence, group]) => (
            <li key={sentence} className="border-l-4 border-warning bg-surface-panel px-4 py-3">
              <p className="font-semibold text-text-primary">
                {sentence}
                {group.length > 1 && <span className="font-normal text-text-secondary"> {group.length} times</span>}
              </p>
              <details className="mt-1 text-sm text-text-secondary">
                <summary className="w-fit cursor-pointer select-none underline underline-offset-2">Where?</summary>
                <ul className="mt-2 space-y-2">
                  {group.map((item, i) => (
                    <li key={i}>
                      {item.page !== null && <span className="font-bold">Page {item.page}: </span>}
                      {item.message}
                      {item.todo && <span className="block">What to do: {item.todo}</span>}
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ─── Composed Dashboard ───────────────────────────────────────────────────────

export interface ResultsDashboardProps {
  job: JobSummary;
  issues: ValidationIssue[];
  images: ImageItem[];
  footnotes: FootnoteItem[];
  pages: PageOcrInfo[];
  tables: TableItem[];
}

// Phase R-2 M4: Manual Review leads — it directly answers "what should the
// reviewer do first," the question the Overview panel exists to answer.
// What Roarly did for you follows (useful context: what's already handled), then
// the detection counts a reviewer consults.
export function ResultsDashboard({ job, issues, images, footnotes, pages, tables }: ResultsDashboardProps) {
  return (
    <div className="space-y-8">
      <ManualReviewSection issues={issues} images={images} />
      <AutomaticRepairsSection job={job} footnotes={footnotes} images={images} pages={pages} />
      <VerifiedSection job={job} pages={pages} tables={tables} />
      {job.status === "complete" && <ChecklistAuditPanel jobId={job.job_id} />}
    </div>
  );
}
