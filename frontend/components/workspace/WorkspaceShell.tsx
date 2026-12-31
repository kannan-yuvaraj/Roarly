"use client";

import { Fragment, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { Panel, PanelGroup, PanelResizeHandle, type ImperativePanelHandle } from "react-resizable-panels";
import { api, type JobStatus } from "@/lib/api";
import { READINESS_WORDS } from "@/lib/plainWords";
import type { ReadinessState } from "@/lib/readinessState";
import { JobStatusBadge } from "@/components/Badge";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LionMark } from "@/components/brand/Logo";
import { Glide } from "@/components/motion";
import {
  IconListen,
  IconExport,
  IconPanelSide,
  IconCheckCircle,
  IconWarningTriangle,
} from "@/components/icons";

// The document workspace as an application window, laid out like VS Code:
//
//   ┌ title bar: file · verdict · view switcher · actions ────────────┐
//   │ activity │ outline │        editor panes         │ review rail  │
//   │   bar    │ sidebar │  (PDF / Markdown / DOCX)    │              │
//   │          │         ├─────── bottom panel ────────┤              │
//   └ status bar: verdict · pending · page · version · timing ────────┘
//
// Below 1024px there is no room for that, so the same pieces become one pane
// at a time with a tab bar along the bottom.
//
// It fills the whole viewport (no site header, no centred column), and
// Fullscreen hands the window to the browser's real fullscreen mode. Every
// piece the old shell had is still here - only where it lives changed.

interface CenterViews {
  pdf: ReactNode;
  markdown: ReactNode;
  docx: ReactNode;
}

interface WorkspaceShellProps {
  filename: string;
  status: JobStatus;
  documentVersion: number | null;
  elapsedSeconds: number;
  durationSeconds: number | null;
  nav: ReactNode;
  // "document" = the editing surface (PDF + Markdown + review rail, driven by
  // object selection). "special" = a whole-document workspace (Images,
  // Reading Order, ...) that takes over the editor area.
  mode: "document" | "special";
  centerViews: CenterViews;
  rightRail: ReactNode;
  specialView: ReactNode;
  bottomPanel: ReactNode;
  // Pure presentational shell: everything below is caller-supplied data or
  // callbacks, never context (the a11y test renders it with no providers).
  activityBar?: ReactNode;
  currentPage?: number | null;
  readiness?: ReadinessState | null;
  pendingCount?: number;
  // The command palette trigger, and the Listen bar with its toggle.
  commands?: ReactNode;
  listenBar?: ReactNode;
  onToggleListen?: () => void;
  onBackToGuide?: () => void;
  jobId?: string;
  docxAvailable?: boolean;
  pdfAvailable?: boolean;
  markdownAvailable?: boolean;
  reportAvailable?: boolean;
  docxStale?: boolean;
  markdownStale?: boolean;
}

const RESIZE_HANDLE =
  "shrink-0 bg-border transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none data-[resize-handle-state=drag]:bg-accent";
const RESIZE_HANDLE_V = `w-px ${RESIZE_HANDLE} data-[resize-handle-state=hover]:w-1`;
// react-resizable-panels puts an inline `overflow: hidden` on every Panel,
// which beats any overflow class - scrolling has to be an inline style too.
const SCROLLS = { overflow: "auto" } as const;
const RESIZE_HANDLE_H = `h-px ${RESIZE_HANDLE} data-[resize-handle-state=hover]:h-1`;

type CenterMode = "all" | "split-pdf-md" | "split-pdf-docx" | "split-md-docx" | "pdf" | "markdown" | "docx";

const CENTER_MODE_IDS: readonly CenterMode[] = ["all", "split-pdf-md", "split-pdf-docx", "split-md-docx", "pdf", "markdown", "docx"];

// The seven layouts are the seven ways to show some of these three.
const VIEWS: { id: keyof CenterViews; label: string; hint: string }[] = [
  { id: "pdf", label: "Original", hint: "The PDF you started with" },
  { id: "markdown", label: "Text", hint: "The text, which you can edit" },
  { id: "docx", label: "Word file", hint: "What you will download" },
];
const SHOWN: Record<CenterMode, (keyof CenterViews)[]> = {
  all: ["pdf", "markdown", "docx"],
  "split-pdf-md": ["pdf", "markdown"],
  "split-pdf-docx": ["pdf", "docx"],
  "split-md-docx": ["markdown", "docx"],
  pdf: ["pdf"],
  markdown: ["markdown"],
  docx: ["docx"],
};
const modeFor = (views: (keyof CenterViews)[]) => CENTER_MODE_IDS.find((m) => SHOWN[m].join() === views.join());

// Every split preset reuses the same nested-PanelGroup shape, just with a
// different pair of centerViews keys.
const SPLIT_PAIRS: Partial<Record<CenterMode, [keyof CenterViews, keyof CenterViews]>> = {
  "split-pdf-md": ["pdf", "markdown"],
  "split-pdf-docx": ["pdf", "docx"],
  "split-md-docx": ["markdown", "docx"],
};

type NarrowPane = "document" | "outline" | "review" | "tools";
const NARROW_PANES: { id: NarrowPane; label: string }[] = [
  { id: "document", label: "Document" },
  { id: "outline", label: "Contents" },
  { id: "review", label: "Suggestions" },
  { id: "tools", label: "Tools" },
];

const NARROW_QUERY = "(max-width: 1023px)";
function useIsNarrow(): boolean {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(NARROW_QUERY);
      query.addEventListener("change", notify);
      return () => query.removeEventListener("change", notify);
    },
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false
  );
}

// Layout preferences are a screen setup, not document data: one global key
// set, read lazily, written in effects (same pattern as ThemeProvider).
const CENTER_MODE_KEY = "rawrs-workspace-center-mode";
const FOCUS_MODE_KEY = "rawrs-workspace-focus-mode";
const BOTTOM_OPEN_KEY = "rawrs-workspace-bottom-open";

function readStored<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  if (typeof window === "undefined") return fallback;
  const stored = window.localStorage.getItem(key);
  return (allowed as readonly string[]).includes(stored ?? "") ? (stored as T) : fallback;
}

function readFlag(key: string): boolean {
  return typeof window !== "undefined" && window.localStorage.getItem(key) === "true";
}

const READINESS_TONE: Record<ReadinessState["label"], string> = {
  "Export Ready": "bg-success/15 text-success",
  "Needs Review": "bg-warning/15 text-warning",
  Blocked: "bg-danger/15 text-danger",
  Validating: "bg-accent/15 text-accent",
  "Validation unavailable": "bg-surface-canvas text-text-secondary border border-border",
};

const TOOL_BUTTON =
  "inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[0.8125rem] font-semibold text-text-secondary transition-colors hover:bg-hover-row hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

// Native <details>/<summary>: no portal, no click-outside handler.
function ExportMenu({
  jobId,
  docxAvailable,
  pdfAvailable,
  markdownAvailable,
  reportAvailable,
  docxStale,
  markdownStale,
}: {
  jobId: string;
  docxAvailable: boolean;
  pdfAvailable: boolean;
  markdownAvailable: boolean;
  reportAvailable: boolean;
  docxStale: boolean;
  markdownStale: boolean;
}) {
  return (
    <details className="menu relative">
      <summary className={`${TOOL_BUTTON} cursor-pointer list-none`}>
        <IconExport className="h-3.5 w-3.5" />
        Download
      </summary>
      <div className="absolute right-0 z-30 mt-1 w-64 rounded border border-border bg-surface-panel p-1.5 shadow-2xl">
        {docxAvailable && (
          <a href={api.downloadUrl(jobId, "docx")} download className="block rounded-lg px-3 py-2 text-sm font-medium text-text-primary hover:bg-hover-row">
            Word file{docxStale ? " (updates as you download)" : ""}
          </a>
        )}
        {docxAvailable && (
          <a href={api.downloadUrl(jobId, "epub")} download className="block rounded-lg px-3 py-2 text-sm font-medium text-text-primary hover:bg-hover-row">
            E-book (EPUB){docxStale ? " (updates as you download)" : ""}
          </a>
        )}
        {pdfAvailable && (
          <a href={api.downloadUrl(jobId, "pdf")} download className="block rounded-lg px-3 py-2 text-sm font-medium text-text-primary hover:bg-hover-row">
            Accessible PDF{docxStale ? " (updates as you download)" : ""}
          </a>
        )}
        {markdownAvailable && (
          <a href={api.downloadUrl(jobId, "markdown")} download className="block rounded-lg px-3 py-2 text-sm font-medium text-text-primary hover:bg-hover-row">
            Text with Markdown{markdownStale ? " (updates as you download)" : ""}
          </a>
        )}
        {reportAvailable && (
          <a href={api.downloadUrl(jobId, "report")} download className="block rounded-lg px-3 py-2 text-sm font-medium text-text-primary hover:bg-hover-row">
            Raw check results (JSON)
          </a>
        )}
        <Link href={`/documents/${jobId}/report`} className="block rounded-lg px-3 py-2 text-sm font-medium text-text-primary hover:bg-hover-row">
          Report to print
        </Link>
      </div>
    </details>
  );
}

function MenuSwitch({ label, hint, on, onClick }: { label: string; hint?: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className="flex min-h-11 w-full items-center gap-3 px-3 text-left text-[0.9375rem] font-semibold hover:bg-hover-row">
      <span aria-hidden="true" className={`grid h-5 w-5 shrink-0 place-items-center border-2 text-xs font-bold ${on ? "border-accent bg-accent text-accent-contrast" : "border-border-strong"}`}>
        {on && "✓"}
      </span>
      <span>
        {label}
        {hint && <span className="block text-sm font-normal text-text-secondary">{hint}</span>}
      </span>
    </button>
  );
}

// The browser's real fullscreen, on the workspace root - so the OS taskbar and
// browser toolbars go too. Esc (the browser's own binding) leaves it.
function useFullscreen() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const sync = () => setIsFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  function toggle() {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void rootRef.current?.requestFullscreen?.().catch(() => undefined);
    }
  }

  return { rootRef, isFullscreen, toggle };
}

export function WorkspaceShell({
  filename,
  status,
  documentVersion,
  elapsedSeconds,
  durationSeconds,
  nav,
  mode,
  centerViews,
  rightRail,
  specialView,
  bottomPanel,
  activityBar,
  currentPage,
  readiness,
  pendingCount,
  commands,
  listenBar,
  onToggleListen,
  onBackToGuide,
  jobId,
  docxAvailable,
  pdfAvailable,
  markdownAvailable,
  reportAvailable,
  docxStale,
  markdownStale,
}: WorkspaceShellProps) {
  const isActive = status === "queued" || status === "processing";
  const [centerMode, setCenterMode] = useState<CenterMode>(() =>
    readStored(CENTER_MODE_KEY, CENTER_MODE_IDS, "split-pdf-docx")
  );
  const [bottomOpen, setBottomOpen] = useState(() => readFlag(BOTTOM_OPEN_KEY));
  const [focusMode, setFocusMode] = useState(() => readFlag(FOCUS_MODE_KEY));
  const [navOpen, setNavOpen] = useState(true);
  const [railOpen, setRailOpen] = useState(true);
  const navPanelRef = useRef<ImperativePanelHandle>(null);
  const railPanelRef = useRef<ImperativePanelHandle>(null);
  const bottomPanelRef = useRef<ImperativePanelHandle>(null);
  const { rootRef, isFullscreen, toggle: toggleFullscreen } = useFullscreen();
  const isNarrow = useIsNarrow();
  const [narrowPane, setNarrowPane] = useState<NarrowPane>("document");
  // Side-by-side layouts need width; the reviewer's choice returns with it.
  const shownMode: CenterMode = isNarrow && SHOWN[centerMode].length > 1 ? "docx" : centerMode;
  const splitPair = SPLIT_PAIRS[shownMode];

  function toggleView(view: keyof CenterViews) {
    const shown = SHOWN[shownMode];
    const next = isNarrow ? [view] : VIEWS.map((v) => v.id).filter((id) => (id === view ? !shown.includes(id) : shown.includes(id)));
    const mode = modeFor(next);
    if (mode) setCenterMode(mode);
  }

  useEffect(() => window.localStorage.setItem(CENTER_MODE_KEY, centerMode), [centerMode]);
  useEffect(() => window.localStorage.setItem(FOCUS_MODE_KEY, String(focusMode)), [focusMode]);
  useEffect(() => window.localStorage.setItem(BOTTOM_OPEN_KEY, String(bottomOpen)), [bottomOpen]);

  // Re-apply a persisted Focus Mode on mount (autoSaveId restores sizes too;
  // collapse() here is a no-op if it already did).
  useEffect(() => {
    if (focusMode) {
      navPanelRef.current?.collapse();
      railPanelRef.current?.collapse();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function toggleFocusMode() {
    const next = !focusMode;
    setFocusMode(next);
    for (const panel of [navPanelRef.current, railPanelRef.current]) {
      if (next) panel?.collapse();
      else panel?.expand();
    }
  }

  function togglePanel(ref: React.RefObject<ImperativePanelHandle | null>) {
    const panel = ref.current;
    if (!panel) return;
    if (panel.isCollapsed()) panel.expand();
    else panel.collapse();
  }

  const timing = isActive
    ? `${elapsedSeconds} seconds so far`
    : durationSeconds !== null
      ? `Took ${durationSeconds.toFixed(1)} seconds`
      : "";

  const editor =
    mode === "special" ? (
      // One shared scroll container for every whole-document workspace.
      <div className="h-full overflow-y-auto p-4 sm:p-6">{specialView}</div>
    ) : shownMode === "all" ? (
      <PanelGroup autoSaveId="rawrs-workspace-center-triple" direction="horizontal">
        {(["pdf", "markdown", "docx"] as const).map((view, index) => (
          <Fragment key={view}>
            {index > 0 && <PanelResizeHandle className={RESIZE_HANDLE_V} />}
            <Panel id={`center-${view}`} order={index + 1} defaultSize={100 / 3} minSize={15} style={SCROLLS} className="bg-surface-canvas">
              {centerViews[view]}
            </Panel>
          </Fragment>
        ))}
      </PanelGroup>
    ) : splitPair ? (
      <PanelGroup autoSaveId="rawrs-workspace-center-split" direction="horizontal">
        <Panel id="center-a" order={1} defaultSize={50} minSize={20} maxSize={80}
          style={SCROLLS} className="bg-surface-canvas">
          {centerViews[splitPair[0]]}
        </Panel>
        <PanelResizeHandle className={RESIZE_HANDLE_V} />
        <Panel id="center-b" order={2} defaultSize={50} minSize={20} maxSize={80}
          style={SCROLLS} className="bg-surface-canvas">
          {centerViews[splitPair[1]]}
        </Panel>
      </PanelGroup>
    ) : (
      <div className="h-full overflow-auto bg-surface-canvas">
        {centerViews[shownMode as keyof CenterViews]}
      </div>
    );

  return (
    <div ref={rootRef} className="flex h-full min-h-[480px] w-full flex-col overflow-hidden bg-surface-canvas text-text-primary">
      {/* ── Title bar ─────────────────────────────────────────────────── */}
      <header className="flex min-h-13 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border bg-surface-panel px-2 py-1.5 lg:flex-nowrap">
        <Link href="/documents" aria-label="Back to my documents" title="Back to my documents" className="shrink-0">
          <LionMark className="h-9 w-9" />
        </Link>
        {onBackToGuide && (
          <button type="button" onClick={onBackToGuide} className="btn btn-quiet min-h-9! shrink-0 px-3! py-1! text-sm!">
            Simple steps
          </button>
        )}
        <div className="flex min-w-0 flex-1 items-center gap-2 lg:flex-initial">
          <span title={filename} className="min-w-[6rem] truncate text-[0.9375rem] font-bold text-text-primary">
            {filename}
          </span>
          {status === "complete" && readiness ? (
            <span
              title={readiness.detail}
              className={`inline-flex shrink-0 items-center gap-1 px-2.5 py-1 text-xs font-bold ${READINESS_TONE[readiness.label]}`}
            >
              {readiness.label === "Export Ready" && <IconCheckCircle className="h-3.5 w-3.5" />}
              {(readiness.label === "Blocked" || readiness.label === "Needs Review") && (
                <IconWarningTriangle className="h-3.5 w-3.5" />
              )}
              {READINESS_WORDS[readiness.label]}
              <span className="sr-only">. {readiness.detail}</span>
            </span>
          ) : (
            <JobStatusBadge status={status} />
          )}
        </div>

        {mode === "document" ? (
          <div role="group" aria-label="Show" className="flex shrink-0 items-center gap-1 max-lg:order-last max-lg:w-full lg:mx-auto">
            <span aria-hidden="true" className="mr-1 text-sm text-text-secondary max-lg:hidden">Show</span>
            {VIEWS.map((view) => {
              const on = SHOWN[shownMode].includes(view.id);
              return (
                <button
                  key={view.id}
                  type="button"
                  aria-pressed={on}
                  title={view.hint}
                  onClick={() => toggleView(view.id)}
                  className={`min-h-9 border px-3 text-sm font-bold max-lg:min-h-11 max-lg:flex-1 ${
                    on ? "border-accent bg-accent text-accent-contrast" : "border-border-strong text-text-primary hover:bg-hover-row"
                  }`}
                >
                  {view.label}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mx-auto max-lg:hidden" />
        )}

        <div className="flex shrink-0 items-center gap-0.5">
          {onToggleListen && (
            <button
              type="button"
              onClick={onToggleListen}
              aria-pressed={!!listenBar}
              title="Hear it read aloud (L)"
              className={`mr-1 inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-bold ${
                listenBar ? "bg-mark text-mark-ink" : "text-text-primary hover:bg-hover-row"
              }`}
            >
              <IconListen className="h-4 w-4" />
              Listen
            </button>
          )}
          {commands}
          {jobId && (docxAvailable || markdownAvailable || reportAvailable) && (
            <ExportMenu
              jobId={jobId}
              docxAvailable={!!docxAvailable}
              pdfAvailable={!!pdfAvailable}
              markdownAvailable={!!markdownAvailable}
              reportAvailable={!!reportAvailable}
              docxStale={!!docxStale}
              markdownStale={!!markdownStale}
            />
          )}
          {!isNarrow && (
            <details className="menu relative">
              <summary className={`${TOOL_BUTTON} cursor-pointer list-none`}>
                <IconPanelSide className="h-4 w-4" />
                Layout
              </summary>
              <div role="group" aria-label="Layout" className="absolute right-0 z-30 mt-1 w-72 border border-border-strong bg-surface-panel p-1.5 shadow-2xl">
                <MenuSwitch label="Contents, on the left" on={navOpen} onClick={() => togglePanel(navPanelRef)} />
                {mode === "document" && <MenuSwitch label="Suggestions, on the right" on={railOpen} onClick={() => togglePanel(railPanelRef)} />}
                <MenuSwitch label="Facts and activity, below" on={bottomOpen} onClick={() => togglePanel(bottomPanelRef)} />
                {mode === "document" && <MenuSwitch label="Just the document" on={focusMode} onClick={toggleFocusMode} />}
                <MenuSwitch label="Fill the screen" hint="Press Esc to come back" on={isFullscreen} onClick={toggleFullscreen} />
              </div>
            </details>
          )}
          <ThemeToggle />
        </div>
      </header>

      {/* ── Body ─────────────────────────────────────────────────────── */}
      {isNarrow ? (
        <div className="min-h-0 flex-1 overflow-y-auto">
          {/* Choosing something in the outline or tools shows it: back to the document. */}
          {narrowPane === "document" && editor}
          {narrowPane === "review" && rightRail}
          {(narrowPane === "outline" || narrowPane === "tools") && (
            <div
              className="view-in"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("button:not([role=tab]):not([aria-expanded])")) setNarrowPane("document");
              }}
            >
              {narrowPane === "outline" ? nav : activityBar}
            </div>
          )}
        </div>
      ) : (
      <div className="flex min-h-0 flex-1">
        {activityBar}
        <PanelGroup autoSaveId="rawrs-workspace-shell-v3" direction="horizontal" className="min-w-0 flex-1">
          <Panel
            id="nav"
            order={1}
            ref={navPanelRef}
            defaultSize={16}
            minSize={10}
            maxSize={35}
            collapsible
            collapsedSize={0}
            onCollapse={() => setNavOpen(false)}
            onExpand={() => setNavOpen(true)}
            style={SCROLLS} className="bg-surface-panel"
          >
            {nav}
          </Panel>
          <PanelResizeHandle className={RESIZE_HANDLE_V} />

          <Panel id="main" order={2} minSize={30} className="min-w-0">
            <PanelGroup autoSaveId="rawrs-workspace-editor-v1" direction="vertical">
              <Panel id="editor" order={1} minSize={30} className="min-h-0 bg-surface-canvas">
                {editor}
              </Panel>
              <PanelResizeHandle className={RESIZE_HANDLE_H} />
              <Panel
                id="bottom"
                order={2}
                ref={bottomPanelRef}
                defaultSize={bottomOpen ? 28 : 0}
                minSize={12}
                maxSize={60}
                collapsible
                collapsedSize={0}
                onCollapse={() => setBottomOpen(false)}
                onExpand={() => setBottomOpen(true)}
                style={SCROLLS} className="bg-surface-panel"
              >
                {bottomOpen && bottomPanel}
              </Panel>
            </PanelGroup>
          </Panel>

          {mode === "document" && (
            <>
              <PanelResizeHandle className={RESIZE_HANDLE_V} />
              <Panel
                id="rail"
                order={3}
                ref={railPanelRef}
                defaultSize={26}
                minSize={16}
                maxSize={45}
                collapsible
                collapsedSize={0}
                onCollapse={() => setRailOpen(false)}
                onExpand={() => setRailOpen(true)}
                style={SCROLLS} className="bg-surface-canvas"
              >
                {rightRail}
              </Panel>
            </>
          )}
        </PanelGroup>
      </div>
      )}

      {listenBar}

      {isNarrow && (
        <div role="group" aria-label="Part of the screen" className="relative flex shrink-0 gap-1 border-t border-border bg-surface-panel p-1.5">
          <Glide active={narrowPane} className="rounded-lg bg-accent/15" />
          {NARROW_PANES.map((pane) => (
            <button
              key={pane.id}
              type="button"
              aria-pressed={narrowPane === pane.id}
              onClick={() => setNarrowPane(pane.id)}
              className={`relative z-10 min-h-11 flex-1 rounded-lg text-sm font-bold ${narrowPane === pane.id ? "text-accent" : "text-text-secondary"}`}
            >
              {pane.label}
              {pane.id === "review" && !!pendingCount && (
                <span className="ml-1 rounded-sm bg-warning/15 px-1.5 text-xs text-warning">{pendingCount}</span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* ── Status bar ───────────────────────────────────────────────── */}
      <footer
        aria-label="Status"
        className="flex h-8 shrink-0 items-center gap-4 border-t border-border bg-surface-panel px-3 text-xs tabular-nums text-text-secondary max-lg:hidden"
      >
        <span aria-live="polite" className="flex items-center gap-4">
          {status === "complete" && readiness && (
            <span className={`px-2 py-0.5 font-bold ${READINESS_TONE[readiness.label]}`}>
              {READINESS_WORDS[readiness.label]}
              {readiness.score != null && ` · ${Math.round(readiness.score * 100)}%`}
            </span>
          )}
          {pendingCount != null && pendingCount > 0 && <span>{pendingCount} to answer</span>}
        </span>
        <span className="ml-auto flex items-center gap-4">
          {mode === "document" && currentPage != null && <span>Page {currentPage}</span>}
          {documentVersion !== null && <span>Version {documentVersion}</span>}
          {timing && <span>{timing}</span>}
        </span>
      </footer>
    </div>
  );
}
