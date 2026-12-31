"use client";

import { useState } from "react";
import { api, type HeadingItem } from "@/lib/api";
import { ObjectInspectorFrame } from "./workspace/ObjectInspectorFrame";
import { CorrectionHistoryList } from "./CorrectionHistoryList";
import { useObjectInspectorContext } from "@/lib/store/useObjectInspectorContext";
import { useDocumentDispatch } from "@/lib/store/DocumentDataContext";

interface Props {
  heading: HeadingItem;
  jobId: string;
  onUpdated: (updated: HeadingItem) => void;
}

const LEVEL_LABELS: Record<number, string> = {
  1: "1, the biggest: the title",
  2: "2: a main section",
  3: "3: a part of a section",
  4: "4: a smaller part",
  5: "5: the smallest",
};

function buildSrAnnouncement(heading: HeadingItem): string {
  return `Heading level ${heading.level}: ${heading.text}`;
}

export function HeadingDetailPanel({ heading, jobId, onUpdated }: Props) {
  const { corrections, documentVersion } = useObjectInspectorContext("heading", null, heading.page_number);
  const dispatch = useDocumentDispatch();
  const [level, setLevel] = useState<number>(heading.level);
  const [text, setText] = useState<string>(heading.text);
  const [note, setNote] = useState<string>(heading.reviewer_note ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDirty =
    level !== heading.level ||
    text !== heading.text ||
    note !== (heading.reviewer_note ?? "");

  async function handleApprove() {
    setSaving(true);
    setError(null);
    try {
      const updated = await api.reviewHeading(jobId, heading.document_order, {
        level: level !== heading.level ? level : undefined,
        text: text !== heading.text ? text : undefined,
        action: "approve",
        reviewer_note: note || undefined,
      });
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleReject() {
    setSaving(true);
    setError(null);
    try {
      const updated = await api.reviewHeading(jobId, heading.document_order, {
        action: "reject",
        reviewer_note: note || undefined,
      });
      onUpdated(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveChanges() {
    if (!isDirty) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await api.reviewHeading(jobId, heading.document_order, {
        level: level !== heading.level ? level : undefined,
        text: text !== heading.text ? text : undefined,
        reviewer_note: note !== (heading.reviewer_note ?? "") ? note : undefined,
      });
      onUpdated(updated);
      setLevel(updated.level);
      setText(updated.text);
      setNote(updated.reviewer_note ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  const srAnnouncement = buildSrAnnouncement({ ...heading, level, text });
  const isRejected = heading.review_status === "rejected";
  const isApproved = heading.review_status === "approved";

  const header = (
    <div>
      <h3 className="text-sm font-semibold text-text-primary">{heading.text || "(untitled heading)"}</h3>
      <p className="text-xs text-text-secondary">Page {heading.page_number}</p>
    </div>
  );

  return (
    <ObjectInspectorFrame
      header={header}
      metadata={
        <div className="space-y-5">
      {/* Heading level */}
      <div>
        <label htmlFor="heading-level" className="block text-xs font-semibold text-text-secondary mb-1">
          How big is it?
        </label>
        <select
          id="heading-level"
          value={level}
          onChange={(e) => setLevel(Number(e.target.value))}
          className="w-full rounded border border-border px-2 py-1.5 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          disabled={saving || isRejected}
        >
          {[1, 2, 3, 4, 5].map((l) => (
            <option key={l} value={l}>{LEVEL_LABELS[l]}</option>
          ))}
        </select>
      </div>

      {/* Heading text */}
      <div>
        <label htmlFor="heading-text" className="block text-xs font-semibold text-text-secondary mb-1">
          What it says
        </label>
        <input
          id="heading-text"
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-full rounded border border-border px-2 py-1.5 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          disabled={saving || isRejected}
        />
      </div>

      {/* Screen reader simulation */}
      <div className="rounded-lg border border-dashed border-border bg-surface-panel p-3">
        <p className="text-xs font-semibold text-text-secondary mb-1.5">
          What a listener hears
        </p>
        <p
          className="text-sm font-mono text-text-primary leading-relaxed"
          aria-label="What a listener hears"
        >
          &quot;{srAnnouncement}&quot;
        </p>
        <p className="mt-1 text-xs text-text-secondary">
          With a screen reader, <kbd className="rounded bg-hover-row px-1 py-0.5 text-xs">H</kbd> moves from heading to heading.
        </p>
      </div>

      {/* Reviewer note */}
      <div>
        <label htmlFor="reviewer-note" className="block text-xs font-semibold text-text-secondary mb-1">
          Your note <span className="font-normal text-text-secondary">(optional)</span>
        </label>
        <textarea
          id="reviewer-note"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Why you changed it (optional)"
          className="w-full rounded border border-border px-2 py-1.5 text-sm resize-none focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          disabled={saving}
        />
      </div>

      {/* Error */}
      {error && (
        <p className="text-sm text-danger" role="alert">{error}</p>
      )}

      {/* Status badge */}
      <div className="border-t border-border pt-3">
        <p className="text-xs text-text-secondary">
          Status:{" "}
          <span className={`font-medium ${
            heading.review_status === "approved" ? "text-success"
            : heading.review_status === "rejected" ? "text-danger"
            : heading.review_status === "level_changed" ? "text-accent"
            : "text-warning"
          }`}>
            {heading.review_status === "detected" && "Waiting for you"}
            {heading.review_status === "approved" && "Looks right"}
            {heading.review_status === "level_changed" && "You changed the level"}
            {heading.review_status === "rejected" && "Not a heading"}
          </span>
        </p>
      </div>
        </div>
      }
      correctionHistory={
        <CorrectionHistoryList
          corrections={corrections}
          jobId={jobId}
          onUpdated={(updated) => dispatch({ type: "UPDATE_CORRECTION", correction: updated })}
          emptyMessage="Roarly has no suggestions for headings on this page."
        />
      }
      version={
        documentVersion !== null ? (
          <p className="text-sm text-text-secondary">Up to date as of version {documentVersion}</p>
        ) : undefined
      }
      actions={
        <>
          {isDirty && (
            <button
              onClick={handleSaveChanges}
              disabled={saving || !text.trim()}
              className="rounded bg-text-secondary px-3 py-1.5 text-sm font-medium text-surface-canvas hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save changes"}
            </button>
          )}
          {!isApproved && !isRejected && (
            <button
              onClick={handleApprove}
              disabled={saving || !text.trim()}
              className="rounded bg-success px-3 py-1.5 text-sm font-medium text-accent-contrast hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Looks right"}
            </button>
          )}
          {isApproved && (
            <button
              onClick={handleApprove}
              disabled={saving || !text.trim()}
              className="rounded bg-success px-3 py-1.5 text-sm font-medium text-accent-contrast hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Looks right after all"}
            </button>
          )}
          {!isRejected && (
            <button
              onClick={handleReject}
              disabled={saving}
              className="rounded border border-danger/40 px-3 py-1.5 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Not a heading"}
            </button>
          )}
          {isRejected && (
            <button
              onClick={handleApprove}
              disabled={saving}
              className="rounded border border-success/40 px-3 py-1.5 text-sm font-medium text-success hover:bg-success/10 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Bring it back"}
            </button>
          )}
        </>
      }
    />
  );
}
