"use client";

import { IN_BROWSER, saveFile } from "@/lib/engine";
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DocumentProvider } from "@/lib/store/DocumentProvider";
import {
  useDocumentData,
  useDocumentDispatch,
  selectHeadings,
  selectTables,
  selectImages,
  selectFootnotes,
  selectLists,
  selectCallouts,
  selectEquations,
  selectCorrections,
  selectPageLabels,
  selectReadingOrder,
  listKey,
  calloutKey,
} from "@/lib/store/DocumentDataContext";
import { useMarkdownViewport } from "@/lib/store/MarkdownViewportContext";
import { useSelection } from "@/lib/store/SelectionContext";
import { useReviewQueue, ANY_OBJECT_TYPE } from "@/lib/store/ReviewQueueContext";
import type { PdfObjectOverlay } from "@/components/PdfViewer";
import { usePdfViewport } from "@/lib/store/PdfViewportContext";
import { useElapsedSeconds } from "@/lib/store/useElapsedSeconds";
import { PipelineView } from "@/components/PipelineView";
import { CommandPalette, type Command } from "@/components/CommandPalette";
import { ListenBar } from "@/components/ListenBar";
import { Loading } from "@/components/motion";
import { LionMark } from "@/components/brand/Logo";
import { PaperLion } from "@/components/brand/PaperLion";
import { useTheme } from "@/lib/theme/ThemeProvider";
import { ResultsDashboard } from "@/components/ResultsDashboard";
import { OutputWorkspace, DownloadControls } from "@/components/OutputWorkspace";
import { WordProof } from "@/components/WordProof";
import { MarkdownEditPane } from "@/components/MarkdownEditPane";
import { DocxPreview } from "@/components/DocxPreview";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import { readinessState } from "@/lib/readinessState";
import { isPending } from "@/lib/correctionFilters";
import { ReviewRail } from "@/components/workspace/ReviewRail";
import { SemanticNavTree, type NavSection } from "@/components/workspace/SemanticNavTree";
import { ActivityBar } from "@/components/workspace/ActivityBar";
import { BottomPanel } from "@/components/workspace/BottomPanel";
import { ValidationIssueTable } from "@/components/ValidationIssueTable";
import { ImageGrid } from "@/components/ImageGrid";
import { TableGrid } from "@/components/TableGrid";
import { HeadingGrid } from "@/components/HeadingGrid";
import { FootnoteTable } from "@/components/FootnoteTable";
import { ListPanel } from "@/components/ListPanel";
import { CalloutPanel } from "@/components/CalloutPanel";
import { EquationsPanel } from "@/components/EquationsPanel";
import { MetadataPanel } from "@/components/MetadataPanel";
import { OcrPageTable } from "@/components/OcrPageTable";
import { ReadingOrderPanel } from "@/components/ReadingOrderPanel";
import { PageLabelManagerPanel } from "@/components/PageLabelManagerPanel";
import { CorrectionsPanel } from "@/components/CorrectionsPanel";
import { ChecklistAuditPanel } from "@/components/ChecklistAuditPanel";
import { FinalDocxPanel } from "@/components/FinalDocxPanel";
import { AutomationPanel } from "@/components/AutomationPanel";
import { GuidedView, type GuideStep } from "@/components/guide/GuidedView";
import { usePersistedState } from "@/lib/hooks/usePersistedState";
import { useReviewTimer } from "@/lib/hooks/useReviewTimer";
import { api, DEMO_JOB_ID } from "@/lib/api";
import { ReadinessPanel } from "@/components/ReadinessPanel";

// Naive positional line diff for the "flash changed lines" signal after a
// live document_version regen — not a real LCS diff (would misreport a
// single inserted line as N changed lines), but good enough to draw the
// reviewer's eye toward what moved. Skips flashing entirely on a
// large-scale rewrite, where line-by-line highlighting isn't useful signal.
function computeChangedLines(oldText: string, newText: string, maxFlash = 80): number[] {
  if (!oldText || oldText === newText) return [];
  const oldLines = oldText.split("\n");
  const newLines = newText.split("\n");
  const changed: number[] = [];
  const max = Math.max(oldLines.length, newLines.length);
  for (let i = 0; i < max; i++) {
    if (oldLines[i] !== newLines[i]) changed.push(i + 1);
    if (changed.length > maxFlash) return [];
  }
  return changed;
}

// One line on what each tool is for, shown above it.
const TOOL_HELP: Record<string, string> = {
  overview: "What Roarly found, what it did by itself, and what still needs a person.",
  headings: "Listeners jump between headings to find their place. Check that each one is really a heading, and the right size.",
  images: "Every picture needs a short description, unless it is only decoration.",
  tables: "Mark which cells are column names, so each number is read with its label. Add a title and a one-line summary.",
  lists: "The lists Roarly found, with anything it would change.",
  footnotes: "Check that each note says what the page says.",
  callouts: "Boxes and side notes. A listener is told where each one starts and ends.",
  equations: "Check the ones Roarly wasn’t sure of, and add a description where the symbols aren’t enough.",
  corrections: "Everything Roarly suggested, and what you decided. You can change your mind here.",
  validation: "What could still trip up a listener. Start with “Must fix”.",
  "reading-order": "The order each page is read aloud. Move anything that comes at the wrong moment.",
  metadata: "The first things a listener hears.",
  "page-labels": "The page numbers printed on the page, so “turn to page 12” works for everyone.",
  ocr: "How each page was read. Look twice at the ones that were hard to read.",
  "export-center": "What is left to settle, both checklists, and your downloads.",
};

// pdfjs-dist touches browser-only globals (DOMMatrix, etc.) that don't
// exist during Next.js's SSR pass of client components — load it
// client-only.
const PdfViewer = dynamic(() => import("@/components/PdfViewer").then((m) => m.PdfViewer), {
  ssr: false,
  loading: () => <Loading>Opening the PDF…</Loading>,
});

export function DocumentWorkspace({ jobId }: { jobId: string }) {
  return (
    <DocumentProvider jobId={jobId}>
      <DocumentWorkspaceContent jobId={jobId} />
    </DocumentProvider>
  );
}

function DocumentWorkspaceContent({ jobId }: { jobId: string }) {
  const state = useDocumentData();
  const dispatch = useDocumentDispatch();
  const { jumpTarget: mdJumpTarget, jumpToLine } = useMarkdownViewport();
  const { selection, select } = useSelection();
  const { pageNumber, jumpToObject } = usePdfViewport();
  const { focusQueue } = useReviewQueue();
  const [activeSpecialView, setActiveSpecialView] = useState("");
  // Bumped by the palette's "Find text" command; SemanticNavTree
  // watches this to switch itself into Search mode (see focusSignal).
  const [searchNonce, setSearchNonce] = useState(0);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [listening, setListening] = useState(false);
  // The guide is where everyone starts. A reviewer who works in the full
  // workspace chooses it once and it stays chosen on this device.
  const [allTools, setAllTools] = usePersistedState<boolean>("roarly-all-tools", false);
  const [step, setStep] = useState<GuideStep | null>(null);
  const router = useRouter();
  const { toggleTheme } = useTheme();
  // The Markdown editor's unsaved draft, which the DOCX pane previews live;
  // docxRefresh re-renders that pane after a save or discard.
  const [markdownDraft, setMarkdownDraft] = useState<string | null>(null);
  const [docxRefresh, setDocxRefresh] = useState(0);
  const shortcutsDialogRef = useRef<HTMLDialogElement>(null);
  const elapsed = useElapsedSeconds(state.job);
  // Active review time, only once there is a finished document to review.
  useReviewTimer(jobId, jobId !== DEMO_JOB_ID && state.job?.status === "complete");

  // Listen follows along in the document panes, so it always opens over them.
  function toggleListen() {
    if (!allTools) {
      setStep((s) => (s === "listen" ? null : "listen"));
      return;
    }
    setListening((on) => !on);
    setActiveSpecialView("");
  }

  function openTool(view = "") {
    setAllTools(true);
    setActiveSpecialView(view);
  }

  const toggleListenRef = useRef(toggleListen);
  useEffect(() => {
    toggleListenRef.current = toggleListen;
  });
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement)?.isContentEditable) return;
      if (e.key === "?") setShortcutsOpen((v) => !v);
      if (e.key === "l") toggleListenRef.current();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Drive the native <dialog> from React state: showModal() (not the open
  // attribute) is what engages the top-layer focus trap + Escape handling.
  useEffect(() => {
    const d = shortcutsDialogRef.current;
    if (!d) return;
    if (shortcutsOpen && !d.open) d.showModal();
    else if (!shortcutsOpen && d.open) d.close();
  }, [shortcutsOpen]);

  // Diff against the markdown from before this render's update, so a live
  // document_version regen can flash exactly what changed (React's
  // "adjust state while rendering" pattern; see computeChangedLines above).
  const [prevMarkdown, setPrevMarkdown] = useState(state.markdown);
  const [markdownFlashLines, setMarkdownFlashLines] = useState<number[]>([]);
  if (prevMarkdown !== state.markdown) {
    setPrevMarkdown(state.markdown);
    setMarkdownFlashLines(computeChangedLines(prevMarkdown, state.markdown));
  }

  // Every hook must run unconditionally on every render, so this stays
  // above the notFound/loading early returns below — selectors here only
  // read always-present dictionary fields off `state`, never `state.job`,
  // so they're safe to compute before job is known to exist.
  const pdfOverlays = useMemo((): PdfObjectOverlay[] => {
    const out: PdfObjectOverlay[] = [];
    for (const h of selectHeadings(state)) {
      if (h.bbox) out.push({ objectType: "heading", objectId: h.document_order, pageNumber: h.page_number, bbox: h.bbox, sourceLine: h.source_line, label: h.text || `H${h.level}` });
    }
    for (const t of selectTables(state)) {
      if (t.bbox) out.push({ objectType: "table", objectId: t.table_id, pageNumber: t.page_number, bbox: t.bbox, sourceLine: t.source_line ?? null, label: t.caption || "Table" });
    }
    for (const img of selectImages(state)) {
      if (img.bbox) out.push({ objectType: "image", objectId: img.image_id, pageNumber: img.page_number, bbox: img.bbox, label: img.figure?.caption || img.figure?.alt_text || "Figure" });
    }
    for (const l of selectLists(state)) {
      if (l.bbox) out.push({ objectType: "list", objectId: listKey(l), pageNumber: l.page_number, bbox: l.bbox, sourceLine: l.source_line ?? null, label: l.items[0]?.text || "List" });
    }
    for (const c of selectCallouts(state)) {
      if (c.bbox) out.push({ objectType: "callout", objectId: calloutKey(c), pageNumber: c.page_number ?? 1, bbox: c.bbox, sourceLine: c.source_line ?? null, label: c.label });
    }
    return out;
  }, [state]);

  const { job, notFound } = state;

  // Phase F-2.2: every page needs its own <title> — screen readers announce
  // it on navigation, and every document workspace previously shared the
  // app's generic title, making tabs/history indistinguishable by name.
  useEffect(() => {
    if (job) document.title = `${job.filename} · Roarly`;
  }, [job]);

  if (notFound) {
    return (
      <main id="main-content" className="flex h-dvh flex-col items-center justify-center gap-4 p-6">
        <LionMark className="h-20 w-20" />
        <p className="display max-w-md text-center text-2xl" role="alert">
          We can&apos;t find this document. It may have been deleted, or part of the link may be missing.
        </p>
        <Link href="/documents" className="btn btn-primary">My documents</Link>
      </main>
    );
  }

  if (!job) {
    return (
      <main id="main-content" className="flex h-dvh items-center justify-center">
        <Loading>Opening the document…</Loading>
      </main>
    );
  }

  const isActive = job.status === "queued" || job.status === "processing";
  const isDone = job.status === "complete" || job.status === "failed";

  const tables = selectTables(state);
  const headings = selectHeadings(state);
  const images = selectImages(state);
  const footnotes = selectFootnotes(state);
  const lists = selectLists(state);
  const callouts = selectCallouts(state);
  const equations = selectEquations(state);
  const corrections = selectCorrections(state);
  const pageLabels = selectPageLabels(state);
  const readingOrder = selectReadingOrder(state);

  const pendingCorrections = corrections.filter(isPending).length;
  const flaggedEquations = equations.filter((e) => e.status === "flagged").length;
  const unreviewedReadingOrder = readingOrder.filter(
    (p) => p.reading_order_status === "unreviewed"
  ).length;
  const labelConflicts = pageLabels.filter((p) => p.label_conflict).length;

  function handlePdfOverlayClick(overlay: PdfObjectOverlay) {
    select(overlay.objectType, overlay.objectId);
    setActiveSpecialView("");
    if (overlay.sourceLine != null) jumpToLine(overlay.sourceLine);
  }

  function handleCorrectionJump(correction: { correction_id: string }) {
    select("correction", correction.correction_id);
    setActiveSpecialView("");
  }

  // The correction object_type each Accessibility-Center special view maps to,
  // for those views whose findings live in the Review Queue. Views not listed
  // here (metadata, reading-order, page-labels, ocr) aren't correction-queue
  // surfaces, so their category cards still open their dedicated workspace.
  const QUEUE_OBJECT_TYPE: Record<string, string> = {
    images: "image",
    tables: "table",
    headings: "heading",
    footnotes: "footnote",
    lists: "list",
    callouts: "callout",
  };

  // Category drill-down (P1-6): if the category's findings are in the Review
  // Queue and there actually are some, filter the queue to that object type
  // and bring it forward — instead of throwing the reviewer into a different
  // full-screen view. Otherwise fall back to the dedicated workspace.
  function handleSelectCategory(specialViewId: string) {
    const objectType = QUEUE_OBJECT_TYPE[specialViewId];
    if (objectType && corrections.some((c) => c.object_type === objectType)) {
      focusQueue(objectType);
    } else {
      setActiveSpecialView(specialViewId);
    }
  }

  const specialViews: NavSection[] = [
    { id: "overview", label: "Summary", group: "" },
    { id: "headings", label: "Headings", group: "On the page", count: headings.length },
    { id: "images", label: "Pictures", group: "On the page", count: images.length },
    { id: "tables", label: "Tables", group: "On the page", count: tables.length },
    { id: "lists", label: "Lists", group: "On the page", count: lists.length },
    { id: "footnotes", label: "Footnotes", group: "On the page", count: footnotes.length },
    { id: "callouts", label: "Boxed text", group: "On the page", count: callouts.length },
    { id: "equations", label: "Equations", group: "On the page", count: equations.length, urgentCount: flaggedEquations },
    { id: "corrections", label: "Suggested fixes", group: "To check", count: corrections.length, urgentCount: pendingCorrections },
    { id: "validation", label: "Problems found", group: "To check", count: state.validationIssues.length },
    { id: "reading-order", label: "Reading order", group: "To check", count: readingOrder.length, urgentCount: unreviewedReadingOrder },
    { id: "metadata", label: "Title and language", group: "To check" },
    { id: "page-labels", label: "Page numbers", group: "To check", count: pageLabels.length, urgentCount: labelConflicts },
    { id: "ocr", label: "Scanned pages", group: "To check" },
    { id: "export-center", label: "Finish and download", group: "Finish" },
  ];

  const downloads: [boolean, "docx" | "epub" | "pdf" | "markdown", string][] = [
    [job.docx_available, "docx", "Download for Word"],
    [job.docx_available, "epub", "Download as an e-book"],
    [job.pdf_available, "pdf", "Download an accessible PDF"],
    [job.markdown_available, "markdown", "Download as Markdown"],
  ];
  const commands: Command[] = [
    { id: "listen", label: listening ? "Stop listening" : "Listen to this document", group: "Action", hint: "L", run: toggleListen },
    {
      id: "find",
      label: "Find text in this document",
      group: "Action",
      run: () => {
        openTool();
        setSearchNonce((n) => n + 1);
      },
    },
    { id: "report", label: "Open the printable report", group: "Action", run: () => router.push(`/documents/${jobId}/report`) },
    ...downloads
      .filter(([available]) => available)
      .map(([, kind, label]) => ({ id: kind, label, group: "Action", run: () => (IN_BROWSER && jobId !== DEMO_JOB_ID ? void saveFile(api.downloadUrl(jobId, kind)) : window.location.assign(api.downloadUrl(jobId, kind))) })),
    { id: "guide", label: "Back to the simple steps", group: "Action", run: () => setAllTools(false) },
    { id: "document", label: "The document, with all tools", group: "Tool", run: () => openTool() },
    ...specialViews.map((view) => ({ id: `view-${view.id}`, label: view.label, group: "Tool", run: () => openTool(view.id) })),
    { id: "theme", label: "Switch light or dark theme", group: "Action", run: toggleTheme },
    { id: "shortcuts", label: "Keyboard shortcuts", group: "Action", hint: "?", run: () => setShortcutsOpen(true) },
    { id: "all", label: "My documents", group: "Page", run: () => router.push("/documents") },
    { id: "new", label: "Fix another PDF", group: "Page", run: () => router.push("/") },
    ...headings.map((h) => ({
      id: `h-${h.document_order}`,
      label: h.text,
      group: "Heading",
      hint: `Heading ${h.level}, page ${h.page_number}`,
      run: () => {
        openTool();
        select("heading", h.document_order);
        jumpToObject(h.page_number, h.bbox);
        if (h.source_line != null) jumpToLine(h.source_line);
      },
    })),
  ];

  function renderSpecialView() {
    switch (activeSpecialView) {
      case "overview":
        return (
          <div className="mx-auto max-w-5xl space-y-6">
            <ResultsDashboard
              job={job!}
              issues={state.validationIssues}
              images={images}
              footnotes={footnotes}
              pages={state.pages}
              tables={tables}
            />
            <OutputWorkspace job={job!} generatedMarkdown={state.markdown} />
            <details className="border border-border bg-surface-panel">
              <summary className="cursor-pointer select-none px-4 py-3 text-sm font-semibold text-text-secondary hover:text-text-primary">
                What Roarly did, step by step
              </summary>
              <div className="border-t border-border p-4">
                <PipelineView status={job!.status} lastStage={job!.last_completed_stage} />
              </div>
            </details>
          </div>
        );
      case "validation":
        return (
          <ValidationIssueTable
            issues={state.validationIssues}
            jobId={jobId}
            onIssueUpdated={(issue) => dispatch({ type: "UPDATE_VALIDATION_ISSUE", issue })}
            onIssueSelect={(issue) => {
              select("validation-issue", issue.issue_id);
              if (issue.page_number !== null) jumpToObject(issue.page_number, null);
            }}
            // Readiness convergence (Commit 1): the banner reads the
            // Accessibility Intelligence Engine (the same source as the
            // header badge and ReadinessPanel), never the frozen
            // ValidationIssue snapshot. compute_readiness/state.readiness is
            // retired in a later commit; mapped to ReadinessReport's shape
            // here (the banner only reads ready + overall_score).
            readiness={
              state.accessibilityReport
                ? {
                    ready: state.accessibilityReport.export_ready,
                    overall_score: state.accessibilityReport.overall_score,
                    categories: [],
                  }
                : null
            }
          />
        );
      case "images":
        return (
          <ImageGrid
            images={images}
            jobId={jobId}
            aiStatus={state.aiStatus}
            onImagesUpdated={(updated) => dispatch({ type: "REPLACE_IMAGES", images: updated })}
          />
        );
      case "tables":
        return (
          <TableGrid
            tables={tables}
            jobId={jobId}
            aiStatus={state.aiStatus}
            onTablesUpdated={(updated) => dispatch({ type: "REPLACE_TABLES", tables: updated })}
          />
        );
      case "headings":
        return (
          <HeadingGrid
            headings={headings}
            jobId={jobId}
            onHeadingsUpdated={(updated) => dispatch({ type: "REPLACE_HEADINGS", headings: updated })}
          />
        );
      case "footnotes":
        return (
          <FootnoteTable
            footnotes={footnotes}
            jobId={jobId}
            onFootnotesUpdated={(updated) => dispatch({ type: "REPLACE_FOOTNOTES", footnotes: updated })}
          />
        );
      case "lists":
        return <ListPanel lists={lists} jobId={jobId} />;
      case "callouts":
        return <CalloutPanel callouts={callouts} jobId={jobId} />;
      case "equations":
        return <EquationsPanel equations={equations} jobId={jobId} />;
      case "metadata":
        return state.metadata ? (
          <MetadataPanel
            metadata={state.metadata}
            jobId={jobId}
            onUpdated={(updated) => dispatch({ type: "UPDATE_METADATA", metadata: updated })}
          />
        ) : (
          <p className="text-sm text-text-secondary">The title and language could not be loaded.</p>
        );
      case "ocr":
        return <OcrPageTable pages={state.pages} />;
      case "reading-order":
        return (
          <ReadingOrderPanel
            pages={readingOrder}
            jobId={jobId}
            onPagesUpdated={(updated) => dispatch({ type: "REPLACE_READING_ORDER", pages: updated })}
          />
        );
      case "page-labels":
        return (
          <PageLabelManagerPanel
            jobId={jobId}
            pages={pageLabels}
            sections={state.pageLabelSections}
            onUpdated={(updated) =>
              dispatch({ type: "UPDATE_PAGE_LABELS", pages: updated.pages, sections: updated.sections })
            }
          />
        );
      case "corrections":
        return (
          <CorrectionsPanel
            corrections={corrections}
            jobId={jobId}
            onCorrectionsUpdated={(updated) => dispatch({ type: "REPLACE_CORRECTIONS", corrections: updated })}
            onCorrectionClick={handleCorrectionJump}
          />
        );
      case "export-center":
        return (
          <div className="space-y-6">
            <ReadinessPanel
              accessibilityReport={state.accessibilityReport}
              onSelectCategory={handleSelectCategory}
              onFixNext={() => {
                // "Fix Next" opens the prioritized Review Queue itself (its
                // default priority sort already surfaces the highest-value item)
                // rather than routing into a category view. Clear the object-type
                // filter so nothing is hidden. (P1-6 — replaces the old
                // hardcoded catMap that dumped unknown categories into Validation.)
                focusQueue(ANY_OBJECT_TYPE);
              }}
            />
            <ChecklistAuditPanel jobId={jobId} />
            <section aria-labelledby="export-center-downloads-heading" className="border border-border bg-surface-panel p-5">
              <h2
                id="export-center-downloads-heading"
                className="display mb-4 text-2xl"
              >
                Downloads
              </h2>
              {job!.docx_available && <WordProof jobId={jobId} version={job!.document_version} headingLevel="h2" />}
              <DownloadControls job={job!} />
            </section>
            <AutomationPanel jobId={jobId} />
            <FinalDocxPanel jobId={jobId} />
          </div>
        );
      default:
        return null;
    }
  }

  const banners = (
    <>
      {job.status === "failed" && (
        <div role="alert" className="shrink-0 border-b border-danger/30 bg-danger/10 px-4 py-2">
          <div className="text-[0.9375rem] font-semibold text-danger">
            {/* With no failed stage, the in-browser version says why in plain words. */}
            {IN_BROWSER && !job.failed_stage
              ? job.error_message
              : "Roarly couldn’t finish this document. You can see how far it got, or try the PDF again."}
            {!(IN_BROWSER && !job.failed_stage) && (job.failed_stage || job.error_message) && (
              <details className="font-normal">
                <summary className="cursor-pointer underline underline-offset-2">Details for whoever runs this site</summary>
                {job.failed_stage && `Stopped at: ${job.failed_stage}. `}
                {job.error_message}
              </details>
            )}
          </div>
        </div>
      )}
      {/* Partial-load banner (P0-4) - an errored result slice must never be
          silently rendered as an empty one. */}
      {state.loadErrors.length > 0 && !(IN_BROWSER && job.status === "failed") && (
        <div
          role="alert"
          className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-warning/40 bg-warning/10 px-4 py-2"
        >
          <p className="text-sm text-warning">
            Part of this document didn&apos;t load ({state.loadErrors.join(", ")}), so something may be missing below.
          </p>
          <button
            type="button"
            onClick={() => dispatch({ type: "REQUEST_RELOAD" })}
            className="shrink-0 rounded border border-warning/50 px-3 py-1 text-sm font-medium text-warning hover:bg-warning/15"
          >
            Load it again
          </button>
        </div>
      )}
    </>
  );

  const pdfPane = (
    <PdfViewer
      jobId={jobId}
      overlays={pdfOverlays}
      selectedOverlayId={selection?.objectId ?? null}
      onOverlayClick={handlePdfOverlayClick}
      readingOrderBlocks={readingOrder.flatMap((p) => p.blocks)}
    />
  );
  const docxPane = (
    <DocxPreview
      jobId={jobId}
      available={job.docx_available}
      documentVersion={job.document_version}
      markdown={markdownDraft}
      refreshKey={docxRefresh}
    />
  );

  return (
    <main id="main-content" className="flex h-dvh flex-col overflow-hidden">
      {/* The page's one H1 (screen-reader heading navigation); visually the
          filename is in the workspace title bar. */}
      <h1 className="sr-only">{job.filename}</h1>
      {banners}

      {isActive && (
        <div className="flex min-h-0 flex-1 flex-col">
          <header className="flex h-13 shrink-0 items-center gap-3 border-b border-border bg-surface-panel px-2">
            <Link href="/documents" aria-label="Roarly, back to documents" className="rounded-lg">
              <LionMark className="h-9 w-9" />
            </Link>
            <span className="truncate text-[0.9375rem] font-bold text-text-primary">{job.filename}</span>
          </header>
          <div className="grid min-h-0 flex-1 place-items-center overflow-y-auto p-5">
            <div className="grid w-full max-w-4xl items-center gap-12 md:grid-cols-[1fr_1.2fr]">
              <PaperLion speaking={job.status === "processing"} className="mx-auto w-full max-w-sm" />
              <div>
                <h2 className="display text-4xl leading-tight text-text-primary">
                  {job.status === "queued" ? "Waiting in line." : "Reading your document."}
                </h2>
                <p className="mb-6 mt-2 max-w-[52ch] text-text-secondary">
                  {job.status === "queued" && "Roarly fixes one document at a time, and yours is in the queue. "}
                  {IN_BROWSER
                    ? "A short PDF takes a few seconds, and a long one a minute or two. Keep this page open until it’s done. After that it’s under "
                    : "A short PDF takes a few seconds. Scanned pages take about 20 seconds each, and pictures two or three minutes. No need to wait here: it will be under "}
                  <Link href="/documents" className="link">My documents</Link>{IN_BROWSER ? ", in this browser." : " when it\u2019s done."}
                </p>
                <PipelineView status={job.status} lastStage={job.last_completed_stage} />
                <p role="status" className="sr-only">
                  {job.status === "queued" ? "Waiting to start." : "Processing."}
                </p>
                <p className="mt-5 text-sm tabular-nums text-text-secondary">{elapsed < 90 ? `${elapsed} seconds` : `${Math.round(elapsed / 60)} minutes`} so far</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {isDone && !allTools && (
        <div className="min-h-0 flex-1">
          <GuidedView
            job={job}
            jobId={jobId}
            step={step}
            onStep={setStep}
            onOpenTools={openTool}
            search={
              <CommandPalette
                commands={commands}
                className="inline-flex min-h-11 items-center gap-2 px-2 font-semibold underline-offset-4 hover:underline"
              />
            }
            page={pdfPane}
            listen={
              <>
                <div className="min-h-0 flex-1">{docxPane}</div>
                <ListenBar />
              </>
            }
          />
        </div>
      )}

      {isDone && allTools && (
        <div className="min-h-0 flex-1">
          <WorkspaceShell
            onBackToGuide={() => setAllTools(false)}
            filename={job.filename}
            status={job.status}
            documentVersion={job.document_version}
            elapsedSeconds={elapsed}
            durationSeconds={job.duration_seconds}
            mode={activeSpecialView ? "special" : "document"}
            currentPage={pageNumber}
            readiness={readinessState(state.accessibilityReport, state.loadErrors.includes("accessibility report"))}
            pendingCount={pendingCorrections}
            commands={
              <CommandPalette
                commands={commands}
                compact
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-text-secondary hover:bg-hover-row hover:text-text-primary"
              />
            }
            onToggleListen={toggleListen}
            listenBar={listening ? <ListenBar onClose={() => setListening(false)} /> : undefined}
            jobId={jobId}
            docxAvailable={job.docx_available}
            pdfAvailable={job.pdf_available}
            markdownAvailable={job.markdown_available}
            reportAvailable={job.report_available}
            docxStale={job.docx_generated_at_version !== null && job.docx_generated_at_version !== job.document_version}
            markdownStale={
              job.markdown_generated_at_version !== null && job.markdown_generated_at_version !== job.document_version
            }
            activityBar={
              <ActivityBar
                sections={specialViews}
                activeSpecialView={activeSpecialView || null}
                onSelect={setActiveSpecialView}
              />
            }
            nav={
              <SemanticNavTree
                specialViews={specialViews}
                activeSpecialView={activeSpecialView || null}
                onSelectSpecialView={setActiveSpecialView}
                focusSignal={searchNonce}
              />
            }
            centerViews={{
              pdf: pdfPane,
              markdown: (
                <MarkdownEditPane
                  jobId={jobId}
                  content={state.markdown}
                  documentVersion={job.document_version}
                  scrollToLine={mdJumpTarget?.line ?? null}
                  scrollNonce={mdJumpTarget?.nonce}
                  flashLines={markdownFlashLines}
                  onDraftChange={setMarkdownDraft}
                  onContentReplaced={(content) => {
                    dispatch({ type: "UPDATE_MARKDOWN", markdown: content });
                    setDocxRefresh((n) => n + 1);
                  }}
                />
              ),
              docx: docxPane,
            }}
            rightRail={
              <ReviewRail
                jobId={jobId}
                aiStatus={state.aiStatus}
                pendingCount={pendingCorrections}
                onOpenValidation={() => setActiveSpecialView("validation")}
              />
            }
            specialView={
              <div key={activeSpecialView} className="view-in">
                <div className="mb-7 max-w-[64ch]">
                  <h2 className="display text-3xl">{specialViews.find((v) => v.id === activeSpecialView)?.label}</h2>
                  <p className="mt-2 text-lg text-text-secondary">{TOOL_HELP[activeSpecialView]}</p>
                </div>
                {renderSpecialView()}
              </div>
            }
            bottomPanel={<BottomPanel job={job} issues={state.validationIssues} />}
          />
        </div>
      )}

      {/* Native <dialog> (P2-11): showModal() gives a focus trap, Escape-to-
          close, aria-modal, and focus restoration to the trigger for free —
          all of which the old hand-rolled overlay lacked. onClose keeps React
          state in sync when the browser closes it (Escape or backdrop). */}
      <dialog
        ref={shortcutsDialogRef}
        onClose={() => setShortcutsOpen(false)}
        onClick={(e) => {
          if (e.target === shortcutsDialogRef.current) setShortcutsOpen(false);
        }}
        className="m-auto w-full max-w-md border border-border bg-surface-panel p-6 text-text-primary shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="display text-2xl text-text-primary">Keyboard shortcuts</h2>
          <button
            type="button"
            onClick={() => setShortcutsOpen(false)}
            className="text-text-secondary hover:text-text-primary"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {([
            ["n / →", "Next suggestion"],
            ["p / ←", "Previous suggestion"],
            ["a", "Use the suggestion"],
            ["r", "Leave it as it is"],
            ["i", "Ignore the suggestion"],
            ["u", "Undo last action"],
            ["e", "Show its details"],
            ["j", "Show it on the page"],
            ["l", "Listen to the document"],
            ["Ctrl K", "Search for a page or tool"],
            ["/", "Search the suggestions"],
            ["?", "Open or close this list"],
          ] as [string, string][]).map(([key, desc]) => (
            <div key={key} className="contents">
              <dt><kbd className="rounded border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-xs text-text-primary">{key}</kbd></dt>
              <dd className="text-text-secondary">{desc}</dd>
            </div>
          ))}
        </dl>
      </dialog>
    </main>
  );
}
