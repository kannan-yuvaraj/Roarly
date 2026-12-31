"use client";

import { writtenDescription } from "@/lib/questions";
import { useState } from "react";
import { api, type AiStatus, type ImageItem, type ReviewAction } from "@/lib/api";
import { AiUnavailableBadge, AltTextStatusBadge } from "./Badge";
import { ObjectInspectorFrame } from "./workspace/ObjectInspectorFrame";
import { CorrectionHistoryList } from "./CorrectionHistoryList";
import { useObjectInspectorContext } from "@/lib/store/useObjectInspectorContext";
import { useDocumentDispatch } from "@/lib/store/DocumentDataContext";

interface Props {
  image: ImageItem;
  jobId: string;
  aiStatus: AiStatus | null;
  onClose: () => void;
  onActionComplete: (updated: ImageItem) => void;
}

export function ImageDetailPanel({ image, jobId, aiStatus, onClose, onActionComplete }: Props) {
  const { corrections, documentVersion } = useObjectInspectorContext("figure", image.image_id, image.page_number);
  const dispatch = useDocumentDispatch();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editText, setEditText] = useState(writtenDescription(image));

  const figure = image.figure;
  const status = figure?.alt_text_status ?? null;

  async function handleGenerate() {
    setLoading(true);
    setError(null);
    try {
      const updated = await api.generateAltText(jobId, image.image_id);
      onActionComplete(updated);
      setEditText(updated.figure?.alt_text ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No description could be written.");
    } finally {
      setLoading(false);
    }
  }

  async function handleAction(action: ReviewAction, altText?: string) {
    setLoading(true);
    setError(null);
    try {
      const updated = await api.reviewImage(jobId, image.image_id, action, altText);
      onActionComplete(updated);
      setEditText(updated.figure?.alt_text ?? "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "That wasn’t saved.");
    } finally {
      setLoading(false);
    }
  }

  const canGenerate =
    !status ||
    status === "pending_review" ||
    status === "rejected" ||
    status === "skipped" ||
    status === "decorative" ||
    status === "complex";

  const header = (
    <div className="flex items-start justify-between gap-2">
      <div>
        <p className="text-sm font-semibold text-text-primary">
          {figure?.label ? `${figure.label}` : `Picture, page ${image.page_number}`}
        </p>
        <p className="text-xs text-text-secondary">Page {image.page_number}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="text-text-secondary hover:text-text-primary text-sm font-medium"
        aria-label="Close detail panel"
      >
        ✕
      </button>
    </div>
  );

  return (
    <ObjectInspectorFrame
      header={header}
      metadata={
        <div className="space-y-4">
      {/* Preview */}
      {image.url && (
        <div className="flex items-center justify-center rounded-md bg-surface-panel overflow-hidden max-h-64">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={api.fileUrl(image.url)}
            alt={figure?.alt_text ?? `Image from page ${image.page_number}`}
            className="max-h-64 max-w-full object-contain"
          />
        </div>
      )}

      {/* Caption */}
      {figure?.caption && (
        <div>
          <p className="text-xs font-medium text-text-secondary mb-1">Caption</p>
          <p className="text-sm text-text-primary">{figure.caption}</p>
        </div>
      )}

      {/* Current alt text (editable) */}
      <div>
        <label htmlFor="alt-text-edit" className="block text-xs font-medium text-text-secondary mb-1">
          Description
        </label>
        <AltTextStatusBadge status={status} />
        <textarea
          id="alt-text-edit"
          className="mt-2 w-full rounded border border-border px-3 py-2 text-sm text-text-primary focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          rows={3}
          value={editText}
          onChange={(e) => setEditText(e.target.value)}
          placeholder="What does this picture show?"
          disabled={loading}
        />
        <div className="mt-1.5 flex gap-2">
          <button
            type="button"
            className="rounded bg-success px-3 py-1.5 text-xs font-medium text-accent-contrast hover:opacity-90 disabled:opacity-50"
            onClick={() => handleAction("approve", editText)}
            disabled={loading || !editText.trim()}
          >
            Save description
          </button>
          <button
            type="button"
            className="rounded bg-surface-panel px-3 py-1.5 text-xs font-medium text-text-primary ring-1 ring-border hover:bg-hover-row disabled:opacity-50"
            onClick={() => handleAction("edit", editText)}
            disabled={loading || !editText.trim()}
          >
            Keep as a draft
          </button>
        </div>
      </div>

      {/* Error */}
      {error && <p className="text-xs text-danger">{error}</p>}
        </div>
      }
      ai={
        figure?.ai_description ? (
          <div className="space-y-2">
            <DetailRow label="Description" value={figure.ai_description} />
            <DetailRow label="Why it is there" value={figure.ai_purpose} />
            <DetailRow label="Words in the picture" value={figure.ai_visible_text} />
            {figure.ai_confidence !== null && (
              <div>
                <p className="text-xs font-medium text-text-secondary mb-0.5">How sure Roarly is</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 rounded-sm bg-accent/20 overflow-hidden">
                    <div
                      className="h-full rounded-sm bg-accent"
                      style={{ width: `${Math.round((figure.ai_confidence ?? 0) * 100)}%` }}
                    />
                  </div>
                  <span className="text-xs text-text-secondary shrink-0">
                    {Math.round((figure.ai_confidence ?? 0) * 100)}%
                  </span>
                </div>
              </div>
            )}
            {figure.ai_warnings.length > 0 && (
              <div>
                <p className="text-xs font-medium text-warning mb-0.5">Watch out for</p>
                <ul className="list-disc list-inside space-y-0.5">
                  {figure.ai_warnings.map((w, i) => (
                    <li key={i} className="text-xs text-warning">{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : undefined
      }
      correctionHistory={
        <CorrectionHistoryList
          corrections={corrections}
          jobId={jobId}
          onUpdated={(updated) => dispatch({ type: "UPDATE_CORRECTION", correction: updated })}
          emptyMessage="Roarly has no suggestions for this figure."
        />
      }
      version={
        documentVersion !== null ? (
          <p className="text-sm text-text-secondary">Up to date as of version {documentVersion}</p>
        ) : undefined
      }
      actions={
        <>
          {canGenerate && aiStatus && !aiStatus.available && (
            <AiUnavailableBadge reason={aiStatus.unavailable_reason} />
          )}
          {canGenerate && (!aiStatus || aiStatus.available) && (
            <button
              type="button"
              className="rounded bg-accent px-3 py-1.5 text-xs font-medium text-accent-contrast hover:opacity-90 disabled:opacity-50"
              onClick={handleGenerate}
              disabled={loading}
            >
              {loading ? "Writing…" : figure?.ai_description ? "Write another" : "Write one for me"}
            </button>
          )}
          {status === "ai_generated" && (
            <button
              type="button"
              className="rounded border border-danger/40 px-3 py-1.5 text-xs font-medium text-danger hover:bg-danger/10 disabled:opacity-50"
              onClick={() => handleAction("reject")}
              disabled={loading}
            >
              Refuse this description
            </button>
          )}
          <button
            type="button"
            className="rounded border border-border px-3 py-1.5 text-xs font-medium text-text-secondary hover:bg-hover-row disabled:opacity-50"
            onClick={() => handleAction("mark_decorative")}
            disabled={loading}
          >
            Just decoration
          </button>
          <button
            type="button"
            className="rounded border border-border px-3 py-1.5 text-xs font-medium text-text-secondary hover:bg-hover-row disabled:opacity-50"
            onClick={() => handleAction("mark_complex")}
            disabled={loading}
          >
            Needs a longer explanation
          </button>
          <button
            type="button"
            className="rounded border border-border px-3 py-1.5 text-xs font-medium text-text-secondary hover:bg-hover-row disabled:opacity-50"
            onClick={() => handleAction("skip")}
            disabled={loading}
          >
            Leave without one
          </button>
        </>
      }
    />
  );
}

function DetailRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;
  return (
    <div>
      <p className="text-xs font-medium text-accent mb-0.5">{label}</p>
      <p className="text-xs text-accent">{value}</p>
    </div>
  );
}
