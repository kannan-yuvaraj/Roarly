"use client";

import { useState } from "react";
import Link from "next/link";
import { api, type JobSummary } from "@/lib/api";
import { MarkdownEditor } from "@/components/MarkdownEditor";
import { DocxPreview } from "@/components/DocxPreview";
import { useArrowKeyTabs } from "@/lib/hooks/useArrowKeyTabs";

// ─── Tab definitions ──────────────────────────────────────────────────────────

type TabId = "markdown" | "docx";

const ACTIVE_TABS: { id: TabId; label: string }[] = [
  { id: "markdown", label: "Text (Markdown)" },
  { id: "docx",     label: "Word file" },
];
const ACTIVE_TAB_IDS = ACTIVE_TABS.map((t) => t.id);

// ─── Tab bar ──────────────────────────────────────────────────────────────────

function WorkspaceTabBar({
  active,
  onSelect,
}: {
  active: TabId;
  onSelect: (id: TabId) => void;
}) {
  // Phase F-3.2 — this bar already had correct role/aria-selected/
  // aria-controls; it was only missing the arrow-key/Home/End keyboard
  // model and roving tabindex, which the shared hook now supplies.
  const { tablistRef, getTabProps } = useArrowKeyTabs({ ids: ACTIVE_TAB_IDS, active, onChange: onSelect });

  return (
    <div
      role="tablist"
      aria-label="What you get"
      ref={tablistRef as React.RefObject<HTMLDivElement>}
      className="flex items-center gap-0.5 border-b border-border overflow-x-auto"
    >
      {/* Active tabs */}
      {ACTIVE_TABS.map((tab) => {
        const isActive = tab.id === active;
        return (
          <button
            key={tab.id}
            {...getTabProps(tab.id)}
            id={`ws-tab-${tab.id}`}
            aria-controls={`ws-panel-${tab.id}`}
            className={`shrink-0 px-4 py-2.5 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors rounded-t-sm ${
              isActive
                ? "border-b-2 border-accent text-accent bg-surface-canvas"
                : "border-b-2 border-transparent text-text-secondary hover:text-text-primary"
            }`}
          >
            {tab.label}
          </button>
        );
      })}

    </div>
  );
}

// ─── Version staleness note ───────────────────────────────────────────────────

function GeneratedAtVersionNote({
  generatedAtVersion,
  currentVersion,
}: {
  generatedAtVersion: number | null;
  currentVersion: number | null;
}) {
  if (generatedAtVersion === null || currentVersion === null) return null;

  const isStale = generatedAtVersion !== currentVersion;

  return (
    <p className={`text-xs ${isStale ? "text-warning" : "text-text-secondary"}`}>
      Made from version {generatedAtVersion}
      {isStale && `. You are now on version ${currentVersion}, so download it again to get your latest changes.`}
    </p>
  );
}

// ─── Markdown tab — read-only projection of the generated output ─────────────
// Editable markdown was removed: edits only lasted the browser session and
// were never persisted server-side. Exports are read-only projections of the
// canonical Document; authoring corrections happens through the Corrections
// workflow, not by hand-editing a generated artifact.

interface MarkdownTabProps {
  generatedMarkdown: string;
  generatedAtVersion: number | null;
  currentVersion: number | null;
}

function MarkdownTab({ generatedMarkdown, generatedAtVersion, currentVersion }: MarkdownTabProps) {
  return (
    <div className="flex flex-col gap-2 h-full">
      <GeneratedAtVersionNote generatedAtVersion={generatedAtVersion} currentVersion={currentVersion} />
      <div style={{ height: "600px" }}>
        <MarkdownEditor initialContent={generatedMarkdown} readOnly />
      </div>
    </div>
  );
}

// ─── Download controls ────────────────────────────────────────────────────────

interface DownloadControlsProps {
  job: JobSummary;
}

// Exported for the Export Center (DocumentWorkspace's composed readiness +
// checklist + downloads view) — one download-row implementation, never two.
export function DownloadControls({ job }: DownloadControlsProps) {
  const buttons: {
    label: string;
    href?: string;
    available: boolean;
    note?: string;
  }[] = [
    {
      label: "Word file",
      href: job.docx_available ? api.downloadUrl(job.job_id, "docx") : undefined,
      available: job.docx_available,
      note: job.docx_generated_at_version !== null && job.docx_generated_at_version !== job.document_version
        ? "stale"
        : undefined,
    },
    {
      label: "E-book (EPUB)",
      href: job.docx_available ? api.downloadUrl(job.job_id, "epub") : undefined,
      available: job.docx_available,
    },
    {
      label: "Accessible PDF",
      href: job.pdf_available ? api.downloadUrl(job.job_id, "pdf") : undefined,
      available: job.pdf_available,
    },
    {
      label: "Text (Markdown)",
      href: job.markdown_available ? api.downloadUrl(job.job_id, "markdown") : undefined,
      available: job.markdown_available,
      note: job.markdown_generated_at_version !== null && job.markdown_generated_at_version !== job.document_version
        ? "stale"
        : undefined,
    },
    {
      label: "Raw check results",
      href: job.report_available ? api.downloadUrl(job.job_id, "report") : undefined,
      available: job.report_available,
    },
  ];

  return (
    <div className="border-t border-border pt-4 mt-4">
      <div className="flex flex-wrap gap-2">
        {buttons.map((btn) =>
          btn.available ? (
            <a
              key={btn.label}
              href={btn.href}
              download
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-canvas px-3 py-2 text-xs font-semibold text-text-primary hover:bg-hover-row focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <svg className="h-3.5 w-3.5 text-text-secondary" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5M16.5 12 12 16.5m0 0L7.5 12m4.5 4.5V3" />
              </svg>
              {btn.label}
              {btn.note && <span className="text-warning font-normal">({btn.note}, document is v{job.document_version})</span>}
            </a>
          ) : (
            <span
              key={btn.label}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-panel px-3 py-2 text-xs text-text-secondary cursor-default"
            >
              {btn.label}
              <span className="italic">not made</span>
            </span>
          )
        )}
        <Link
          href={`/documents/${job.job_id}/report`}
          className="inline-flex items-center gap-1.5 rounded-md border border-accent bg-accent/10 px-3 py-2 text-xs font-semibold text-accent hover:bg-accent/20"
        >
          Report to print
        </Link>
      </div>
    </div>
  );
}

// ─── Composed workspace ───────────────────────────────────────────────────────

interface OutputWorkspaceProps {
  job: JobSummary;
  generatedMarkdown: string;
}

export function OutputWorkspace({ job, generatedMarkdown }: OutputWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<TabId>("markdown");

  return (
    <section aria-labelledby="workspace-heading" className="rounded border border-border bg-surface-panel overflow-hidden">
      {/* Section header */}
      <div className="flex items-center justify-between border-b border-border px-5 py-3">
        <h2 id="workspace-heading" className="text-xs font-semibold text-text-secondary">
          What you get
        </h2>
        <div className="flex items-center gap-3">
          {job.document_version !== null && (
            <span className="rounded border border-border px-2 py-0.5 font-mono text-xs text-text-secondary">
              Document v{job.document_version}
            </span>
          )}
          {!job.markdown_available && !job.docx_available && (
            <span className="text-xs text-text-secondary">Nothing was made</span>
          )}
        </div>
      </div>

      {/* Tab bar */}
      <div className="px-2 pt-1">
        <WorkspaceTabBar active={activeTab} onSelect={setActiveTab} />
      </div>

      {/* Tab panels */}
      <div className="p-5">
        <div
          role="tabpanel"
          id="ws-panel-markdown"
          aria-labelledby="ws-tab-markdown"
          hidden={activeTab !== "markdown"}
        >
          {activeTab === "markdown" && (
            <MarkdownTab
              generatedMarkdown={generatedMarkdown}
              generatedAtVersion={job.markdown_generated_at_version}
              currentVersion={job.document_version}
            />
          )}
        </div>

        <div
          role="tabpanel"
          id="ws-panel-docx"
          aria-labelledby="ws-tab-docx"
          hidden={activeTab !== "docx"}
        >
          {activeTab === "docx" && (
            <div className="space-y-2">
              <GeneratedAtVersionNote
                generatedAtVersion={job.docx_generated_at_version}
                currentVersion={job.document_version}
              />
              <DocxPreview jobId={job.job_id} available={job.docx_available} />
            </div>
          )}
        </div>


        {/* Downloads always visible at the bottom */}
        <DownloadControls job={job} />
      </div>
    </section>
  );
}
