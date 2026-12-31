"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type CorrectionItem } from "@/lib/api";
import { STATUS_TABS, batchCauseKey, isResolved, statusTabMatches, type StatusTab } from "@/lib/correctionFilters";
import { useDocumentData, useDocumentDispatch, selectCorrections } from "@/lib/store/DocumentDataContext";
import { useSelection } from "@/lib/store/SelectionContext";
import { usePdfViewport } from "@/lib/store/PdfViewportContext";
import { CorrectionHistoryList } from "@/components/CorrectionHistoryList";
import { useListReviewKeyboard } from "@/lib/hooks/useListReviewKeyboard";
import { usePersistedState } from "@/lib/hooks/usePersistedState";
import { useReviewAction } from "@/lib/hooks/useReviewAction";
import { useReviewQueue } from "@/lib/store/ReviewQueueContext";
import { Burst, Glide } from "@/components/motion";
import { codeWords, typeWord } from "@/lib/plainWords";

type SortKey = "document_order" | "confidence" | "page_number" | "priority";

const SORT_OPTIONS: { id: SortKey; label: string }[] = [
  { id: "priority", label: "Most important first" },
  { id: "document_order", label: "Order found" },
  { id: "confidence", label: "Most certain first" },
  { id: "page_number", label: "Page by page" },
];

function priorityScore(c: CorrectionItem): number {
  let score = 0;
  if (c.severity === "error") score += 300;
  else if (c.severity === "warning") score += 200;
  else score += 100;
  score += Math.round((c.confidence ?? 0) * 100);
  return score;
}

const ANY = "__any__";

function matchesSearch(c: CorrectionItem, query: string): boolean {
  if (!query) return true;
  const haystack = `${c.problem} ${c.reason} ${c.current_value} ${c.suggested_value} ${c.rule_id ?? ""}`.toLowerCase();
  return haystack.includes(query.toLowerCase());
}

// The Reviewer Workspace (M-4) — fills the "Review Queue" slot
// OutputWorkspace.tsx previously listed under SOON_TABS. One-item-at-a-time
// triage over the same document.corrections the Corrections bottom panel
// already lists, reusing CorrectionRow (via CorrectionHistoryList) for the
// actual card — no second proposal-card implementation. Selecting the
// current item syncs ContextInspectorRail (existing SelectionContext) and
// jumps the PDF (usePdfViewport — the same call SemanticNavTree/
// ContextInspectorRail already make) to the affected page.
//
// Filter/sort/search all run client-side over the already-fetched
// correction list — per-document volumes measured so far are in the low
// hundreds, not thousands (see Phase M-4 design review), so this is not a
// premature optimization to skip. `filtered` below is the exact seam a
// later virtualized-list pass would wrap, without touching the filter/sort
// logic itself.
export function ReviewerWorkspace({ jobId, active = true }: { jobId: string; active?: boolean }) {
  const state = useDocumentData();
  const dispatch = useDocumentDispatch();
  const { select } = useSelection();
  const { jumpToObject } = usePdfViewport();
  const { review, reviewBatch } = useReviewAction(jobId);
  // Asset-type filter is the shared, persisted queue filter (P1-6/P1-7):
  // category cards in the Accessibility Center set it, and it survives reloads.
  const { objectTypeFilter: assetType, setObjectTypeFilter: setAssetType } = useReviewQueue();
  const corrections = selectCorrections(state);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const filtersRef = useRef<HTMLDetailsElement>(null);

  const [statusTab, setStatusTab] = usePersistedState<StatusTab>("rawrs:rw:statusTab", "pending");
  const [severity, setSeverity] = useState<string>(ANY);
  const [ruleId, setRuleId] = useState<string>(ANY);
  const [minConfidence, setMinConfidence] = useState<string>("");
  const [pageFilter, setPageFilter] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [sortKey, setSortKey] = usePersistedState<SortKey>("rawrs:rw:sortKey", "priority");
  const [index, setIndex] = useState(0);

  const assetTypeOptions = useMemo(
    () => Array.from(new Set(corrections.map((c) => c.object_type))).sort(),
    [corrections]
  );
  const severityOptions = useMemo(
    () => Array.from(new Set(corrections.map((c) => c.severity).filter((s): s is string => s !== null))).sort(),
    [corrections]
  );
  const ruleIdOptions = useMemo(
    () => Array.from(new Set(corrections.map((c) => c.rule_id).filter((r): r is string => r !== null))).sort(),
    [corrections]
  );

  const filtered = useMemo(() => {
    const minConf = minConfidence.trim() === "" ? null : Number(minConfidence) / 100;
    const page = pageFilter.trim() === "" ? null : Number(pageFilter);

    const result = corrections.filter((c) => {
      if (!statusTabMatches(c, statusTab)) return false;
      if (assetType !== ANY && c.object_type !== assetType) return false;
      if (severity !== ANY && c.severity !== severity) return false;
      if (ruleId !== ANY && c.rule_id !== ruleId) return false;
      if (minConf !== null && (c.confidence === null || c.confidence < minConf)) return false;
      if (page !== null && c.page_number !== page) return false;
      if (!matchesSearch(c, search)) return false;
      return true;
    });

    const sorted = [...result].sort((a, b) => {
      if (sortKey === "priority") return priorityScore(b) - priorityScore(a);
      if (sortKey === "confidence") return (b.confidence ?? -1) - (a.confidence ?? -1);
      if (sortKey === "page_number") return (a.page_number ?? Infinity) - (b.page_number ?? Infinity);
      return a.created_at.localeCompare(b.created_at);
    });

    return sorted;
  }, [corrections, statusTab, assetType, severity, ruleId, minConfidence, pageFilter, search, sortKey]);

  // Derived during render, not clamped via a setState-in-effect: when the
  // filtered set shrinks (a decision moves the current item out of view,
  // or a filter narrows the set), this keeps the pointer valid without an
  // extra render.
  const clampedIndex = Math.min(index, Math.max(0, filtered.length - 1));
  const current = filtered[clampedIndex] ?? null;

  // Sync the rest of the workspace to whichever proposal is currently
  // focused — reuses the existing selection mechanism and the same
  // select()+jumpToObject() pairing SemanticNavTree/ContextInspectorRail
  // already use, rather than a new sync channel.
  useEffect(() => {
    if (!current) return;
    select("correction", current.correction_id);
    if (current.page_number !== null) jumpToObject(current.page_number, null);
  }, [current, select, jumpToObject]);

  // When the shared asset-type filter changes (e.g. a category card in the
  // Accessibility Center set it), land on the first matching item.
  const [indexedAssetType, setIndexedAssetType] = useState(assetType);
  if (indexedAssetType !== assetType) {
    setIndexedAssetType(assetType);
    setIndex(0);
  }

  const activeFilterCount = [assetType !== ANY, severity !== ANY, ruleId !== ANY, minConfidence.trim() !== "", pageFilter.trim() !== "", search !== ""].filter(Boolean).length;
  const totalCount = corrections.length;
  const reviewedCount = corrections.filter(isResolved).length;
  const acceptedCount = corrections.filter((c) => c.status === "accepted" || c.status === "auto_applied" || c.status === "edited").length;
  const rejectedCount = corrections.filter((c) => c.status === "rejected").length;
  const ignoredCount = corrections.filter((c) => c.status === "ignored").length;

  function handleUpdated(updated: CorrectionItem) {
    dispatch({ type: "UPDATE_CORRECTION", correction: updated });
  }

  function resetToFirst() {
    setIndex(0);
  }

  const runAction = useCallback(
    async (action: "accept" | "reject" | "ignore" | "undo") => {
      if (!current) return;
      // Shared pipeline (P1-5): keyboard actions now get the exact toast +
      // undo + error handling + live-score refresh the buttons get. The
      // shared hook already surfaces failures via toast, so a throw here just
      // stops the auto-advance rather than needing its own UI.
      try {
        await review(current, action);
      } catch {
        /* surfaced by the shared pipeline's toast */
      }
      // ponytail: auto-advance — the resolved item leaves the "pending"
      // filter on next render, so the same clampedIndex naturally points
      // to the next item. No explicit index bump needed.
    },
    [current, review]
  );

  // Batch review: only for pending corrections the backend classified as
  // deterministic (Phase E) — judgement corrections are always decided one at
  // a time, whatever their confidence or shared cause. The deterministic items
  // in view must also share one cause (object_type + field + reason_code).
  // One all-or-nothing request, one Undo-all.
  const [bulkRunning, setBulkRunning] = useState(false);
  const pendingInView = useMemo(
    () => filtered.filter((c) => !isResolved(c) && c.decision_basis === "deterministic"),
    [filtered]
  );
  const pendingCause = useMemo(() => batchCauseKey(pendingInView), [pendingInView]);
  const batchLabel = `${codeWords(pendingInView[0]?.reason_code ?? "suggestion")} fixes`;

  async function acceptBatch() {
    if (bulkRunning || pendingCause === null || pendingInView.length < 2) return;
    setBulkRunning(true);
    try {
      await reviewBatch(pendingInView, "accept", batchLabel);
    } catch {
      /* surfaced by reviewBatch's toast */
    } finally {
      setBulkRunning(false);
    }
  }

  // M-4.3 (Proposal Review Experience) — keyboard-first review, now built
  // on the shared useListReviewKeyboard hook (Phase F-3.1) so any future
  // workspace extends this exact reference implementation instead of a
  // second, parallel shortcut scheme. Ignored while focus is inside a text
  // input/textarea/select (search box, the Proposal Card's edit-value/
  // reviewer-notes fields) so shortcut letters don't fight with normal
  // typing — see the on-screen legend below for the full, documented list.
  const keyActions = useMemo(
    () => ({
      a: () => runAction("accept"),
      r: () => runAction("reject"),
      i: () => runAction("ignore"),
      u: () => runAction("undo"),
      // Open Inspector: re-affirms the sync to the right-rail Inspector —
      // meaningful if the reviewer navigated it away.
      e: () => current && select("correction", current.correction_id),
      // Jump to PDF: jumpToObject's nonce always bumps (see
      // PdfViewportContext.tsx), so re-jumping to the same page still
      // re-triggers the PDF pane's scroll/highlight.
      j: () => current?.page_number !== null && current && jumpToObject(current.page_number, null),
    }),
    [runAction, current, select, jumpToObject]
  );

  useListReviewKeyboard({
    onNext: () => setIndex(Math.min(filtered.length - 1, clampedIndex + 1)),
    onPrev: () => setIndex(Math.max(0, clampedIndex - 1)),
    onSearch: () => {
      if (filtersRef.current) filtersRef.current.open = true;
      searchInputRef.current?.focus();
    },
    keyActions,
    enabled: active,
  });

  const insight = useMemo(() => {
    if (corrections.length < 3) return null;
    const typeCounts = new Map<string, number>();
    for (const c of corrections) {
      typeCounts.set(c.object_type, (typeCounts.get(c.object_type) ?? 0) + 1);
    }
    const dominant = [...typeCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    if (!dominant) return null;
    const pct = Math.round((dominant[1] / corrections.length) * 100);
    if (pct < 40) return null;
    const pending = corrections.filter((c) => !isResolved(c));
    const blockingCount = pending.filter((c) => c.severity === "error").length;
    const parts: string[] = [];
    parts.push(`Most of these (${pct}%) are about one thing: ${typeWord(dominant[0]).toLowerCase()}.`);
    if (blockingCount > 0) parts.push(`${blockingCount} must be settled before the document is ready.`);
    return parts.join(" ");
  }, [corrections]);

  if (corrections.length === 0) {
    return (
      <p className="text-sm text-text-secondary">
        Roarly has no suggestions for this document.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      {/* Progress + position. Prev/Next sit in this row (was its own row) so
          the proposal card starts high in the rail (Phase D). */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
        <span>
          {reviewedCount} of {totalCount} answered
          {reviewedCount > 0 && (
            <span className="ml-2 text-text-secondary">
              {/* Only the non-zero counts: "1 accepted" instead of
                  "1 accepted / 0 rejected / 0 ignored", which wrapped this row
                  and pushed the card down the rail. */}
              {[
                [acceptedCount, "used"],
                [rejectedCount, "refused"],
                [ignoredCount, "ignored"],
              ]
                .filter(([n]) => (n as number) > 0)
                .map(([n, label]) => `${n} ${label}`)
                .join(" · ")}
            </span>
          )}
        </span>
        <span className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIndex(Math.max(0, clampedIndex - 1))}
            disabled={clampedIndex === 0}
            aria-label="Previous suggestion"
            className="rounded border border-border px-2 py-0.5 text-sm font-medium text-text-primary hover:bg-hover-row disabled:opacity-40"
          >
            ←
          </button>
          {filtered.length > 0 && (
            <span>
              {clampedIndex + 1} of {filtered.length} {STATUS_TABS.find((t) => t.id === statusTab)?.label.toLowerCase()}
            </span>
          )}
          <button
            type="button"
            onClick={() => setIndex(Math.min(filtered.length - 1, clampedIndex + 1))}
            disabled={clampedIndex >= filtered.length - 1}
            aria-label="Next suggestion"
            className="rounded border border-border px-2 py-0.5 text-sm font-medium text-text-primary hover:bg-hover-row disabled:opacity-40"
          >
            →
          </button>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-sm bg-surface-elevated">
        <div
          className="h-full rounded-sm bg-accent transition-[width] duration-700 ease-[var(--ease-out)]"
          style={{ width: `${totalCount ? Math.round((reviewedCount / totalCount) * 100) : 0}%` }}
        />
      </div>

      {/* Current proposal — reuses CorrectionRow via CorrectionHistoryList,
          not a second card implementation. */}
      {current ? (
        <CorrectionHistoryList corrections={[current]} jobId={jobId} onUpdated={handleUpdated} />
      ) : (
        reviewedCount === totalCount && statusTab === "pending" ? (
          <div role="status" className="view-in relative overflow-hidden rounded border border-success/40 bg-success/10 px-4 py-10 text-center">
            <Burst />
            <p className="text-lg font-bold text-text-primary">All answered.</p>
            <p className="mt-1 text-sm text-text-secondary">Go to “Finish and download” when you’re ready.</p>
          </div>
        ) : (
          <p className="rounded-lg border border-border p-4 text-sm text-text-secondary">
            Nothing matches. Try clearing a filter.
          </p>
        )
      )}

      {/* Batch review — one cause only; see acceptBatch. */}
      {statusTab === "pending" && pendingInView.length > 1 && (
        pendingCause !== null ? (
          <button
            type="button"
            onClick={acceptBatch}
            disabled={bulkRunning}
            className="rounded-lg border border-success/40 bg-success/5 px-3 py-2 text-sm font-medium text-success hover:bg-success/10 disabled:opacity-50"
          >
            {bulkRunning ? "Saving…" : `Use all ${pendingInView.length}: ${batchLabel}`}
          </button>
        ) : (
          <p className="text-xs text-text-secondary">
            There are several kinds of small repair here. Pick one kind under “Search and filter” to accept them together.
          </p>
        )
      )}

      {/* Status tabs — the view's scope, kept visible but below the proposal
          (Phase D) so the card starts near the top of the rail. */}
      <div role="group" aria-label="Show" className="relative flex flex-wrap items-center rounded-lg border border-border bg-surface-panel p-1">
        <Glide active={statusTab} className="rounded-md bg-surface-elevated" />
        {STATUS_TABS.map((tab) => {
          const count = corrections.filter((c) => statusTabMatches(c, tab.id)).length;
          const isActive = statusTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setStatusTab(tab.id);
                resetToFirst();
              }}
              aria-pressed={isActive}
              className={`relative z-10 flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-bold ${
                isActive
                  ? "text-text-primary"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {tab.label}
              {count > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-sm bg-surface-canvas px-1 font-mono text-xs text-text-secondary">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Search, sort and filters: collapsed below the proposal so the card
          is visible on open. Native <details> keeps it keyboard-operable; the
          summary names how many filters narrow the view, so a collapsed
          filter is never invisible. "/" opens it before focusing search. */}
      <details ref={filtersRef} className="rounded-lg border border-border">
        <summary className="cursor-pointer select-none px-3 py-2 text-xs font-medium text-text-secondary hover:text-text-primary">
          Search and filter
          {activeFilterCount > 0 && (
            <span className="ml-2 rounded-sm bg-accent/15 px-1.5 font-mono text-xs font-semibold text-accent">
              {activeFilterCount} on
            </span>
          )}
        </summary>
        <div className="flex flex-col gap-3 border-t border-border p-3">
          {/* Search + sort */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                resetToFirst();
              }}
              placeholder="Search the suggestions"
              aria-label="Search the suggestions"
              className="min-w-0 flex-1 rounded border border-border bg-surface-canvas px-2 py-1.5 text-sm text-text-primary focus:border-accent focus:outline-none"
            />
            <label className="flex items-center gap-1.5 text-xs text-text-secondary">
              Sort
              <select
                value={sortKey}
                onChange={(e) => setSortKey(e.target.value as SortKey)}
                className="rounded border border-border bg-surface-canvas px-2 py-1.5 text-sm text-text-primary focus:border-accent focus:outline-none"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1.5 text-xs text-text-secondary">
              About
              <select
                value={assetType}
                onChange={(e) => {
                  setAssetType(e.target.value);
                  resetToFirst();
                }}
                className="rounded border border-border bg-surface-canvas px-2 py-1.5 text-sm text-text-primary focus:border-accent focus:outline-none"
              >
                <option value={ANY}>Any</option>
                {assetTypeOptions.map((t) => (
                  <option key={t} value={t}>
                    {typeWord(t)}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-xs text-text-secondary">
              Importance
              <select
                value={severity}
                onChange={(e) => {
                  setSeverity(e.target.value);
                  resetToFirst();
                }}
                className="rounded border border-border bg-surface-canvas px-2 py-1.5 text-sm text-text-primary focus:border-accent focus:outline-none"
              >
                <option value={ANY}>Any</option>
                {severityOptions.map((s) => (
                  <option key={s} value={s}>
                    {{ error: "Must fix", warning: "Worth fixing", info: "For your information" }[s] ?? s}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-xs text-text-secondary">
              Kind
              <select
                value={ruleId}
                onChange={(e) => {
                  setRuleId(e.target.value);
                  resetToFirst();
                }}
                className="rounded border border-border bg-surface-canvas px-2 py-1.5 text-sm text-text-primary focus:border-accent focus:outline-none"
              >
                <option value={ANY}>Any</option>
                {ruleIdOptions.map((r) => (
                  <option key={r} value={r}>
                    {codeWords(corrections.find((c) => c.rule_id === r)?.reason_code ?? r)}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-xs text-text-secondary">
              At least this certain (%)
              <input
                type="number"
                min={0}
                max={100}
                value={minConfidence}
                onChange={(e) => {
                  setMinConfidence(e.target.value);
                  resetToFirst();
                }}
                placeholder="e.g. 95"
                className="w-20 rounded border border-border bg-surface-canvas px-2 py-1.5 text-sm text-text-primary focus:border-accent focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-1.5 text-xs text-text-secondary">
              Page
              <input
                type="number"
                min={1}
                value={pageFilter}
                onChange={(e) => {
                  setPageFilter(e.target.value);
                  resetToFirst();
                }}
                placeholder="e.g. 128"
                className="w-20 rounded border border-border bg-surface-canvas px-2 py-1.5 text-sm text-text-primary focus:border-accent focus:outline-none"
              />
            </label>
          </div>
        </div>
      </details>

      {/* Insight card */}
      {insight && (
        <p className="rounded-lg border border-accent/20 bg-accent/5 px-3 py-2 text-xs text-text-secondary">
          {insight}
        </p>
      )}

      <details className="text-sm text-text-secondary">
        <summary className="cursor-pointer select-none py-1.5 underline underline-offset-2">Use the keyboard instead</summary>
        <p className="py-1 leading-loose">
          {[["n", "next"], ["p", "previous"], ["a", "use it"], ["r", "leave as it is"], ["i", "ignore"], ["u", "undo"], ["e", "details"], ["j", "show on the page"], ["/", "search"]].map(([key, does]) => (
            <span key={key} className="mr-4 inline-block">
              <kbd className="mr-1 border border-border-strong bg-surface-panel px-1.5 font-sans font-bold text-text-primary">{key}</kbd>
              {does}
            </span>
          ))}
        </p>
      </details>
    </div>
  );
}
