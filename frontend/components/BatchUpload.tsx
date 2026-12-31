"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, ApiError, type JobStatus } from "@/lib/api";
import { DropZone } from "./DropZone";

// Batch PDF upload (frontend plan item 5). The backend takes one file per
// request, so the queue lives here: files upload strictly one at a time
// (the pipeline itself is the heavy resource), each file shows its own
// state, and cancel stops the queue and aborts the in-flight request.
// Honest limitation, stated in the UI: once a request has reached the
// backend the pipeline may still process that file server-side — cancel
// means "stop queuing and stop tracking", not a server-side kill.

type QueueState = "queued" | "uploading" | "done" | "error" | "cancelled";

const POLL_INTERVAL_MS = 3000;

interface QueueItem {
  id: number;
  file: File;
  state: QueueState;
  jobId?: string;
  /** Where the server has got to with it, once it has arrived. */
  jobStatus?: JobStatus;
  error?: string;
}

const STATE_LABEL: Record<QueueState, string> = {
  queued: "Waiting",
  uploading: "Sending…",
  done: "In line",
  error: "Didn’t work",
  cancelled: "Stopped",
};

const JOB_LABEL: Record<JobStatus, string> = {
  queued: "In line",
  processing: "Being read",
  complete: "Ready",
  failed: "Didn’t work",
};

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function BatchUpload() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  // The run loop reads the list through a ref, and `update` writes both at
  // once: were the ref only refreshed on render, an upload that finished before
  // the next render would be picked up and sent again. The pump counter
  // (re)starts the loop after files are added - a mount-scoped effect, so adding
  // files mid-run can never abort the in-flight upload via effect cleanup.
  const itemsRef = useRef<QueueItem[]>([]);
  const runningRef = useRef(false);
  const nextIdRef = useRef(1);
  const controllerRef = useRef<AbortController | null>(null);
  const [pump, setPump] = useState(0);

  const update = useCallback((change: (prev: QueueItem[]) => QueueItem[]) => {
    itemsRef.current = change(itemsRef.current);
    setItems(itemsRef.current);
  }, []);

  useEffect(() => {
    if (runningRef.current) return;
    let alive = true;
    runningRef.current = true;

    async function run() {
      while (alive) {
        const next = itemsRef.current.find((q) => q.state === "queued");
        if (!next) break;
        update((prev) => prev.map((q) => (q.id === next.id ? { ...q, state: "uploading" } : q)));
        const controller = new AbortController();
        controllerRef.current = controller;
        try {
          const upload = await api.uploadDocument(next.file, undefined, [], true, controller.signal);
          if (!alive) break;
          update((prev) =>
            prev.map((q) => (q.id === next.id ? { ...q, state: "done", jobId: upload.job_id } : q))
          );
        } catch (err) {
          if (!alive) break;
          const aborted = controller.signal.aborted;
          update((prev) =>
            prev.map((q) =>
              q.id === next.id
                ? {
                    ...q,
                    state: aborted ? "cancelled" : "error",
                    error: aborted
                      ? undefined
                      : err instanceof ApiError
                        ? err.message
                        : "Roarly's processing service did not answer.",
                  }
                : q
            )
          );
        } finally {
          controllerRef.current = null;
        }
      }
      runningRef.current = false;
    }

    void run();
    return () => {
      alive = false;
      runningRef.current = false;
      controllerRef.current?.abort();
    };
  }, [pump, update]);

  // Follow each document until the server is finished with it: arriving is not
  // the same as being fixed, and a damaged PDF only shows itself here.
  const watching = items.some((q) => q.jobId && q.jobStatus !== "complete" && q.jobStatus !== "failed");
  useEffect(() => {
    if (!watching) return;
    let alive = true;
    const check = () =>
      api.listDocuments().then(
        (jobs) => {
          if (!alive) return;
          const status = new Map(jobs.map((job) => [job.job_id, job.status]));
          update((prev) => prev.map((q) => (q.jobId && status.has(q.jobId) ? { ...q, jobStatus: status.get(q.jobId) } : q)));
        },
        () => undefined // a missed check is made up by the next one
      );
    void check();
    const timer = setInterval(check, POLL_INTERVAL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [watching, update]);

  function addFiles(files: File[]) {
    const pdfs = files.filter((f) => f.name.toLowerCase().endsWith(".pdf"));
    if (pdfs.length === 0) {
      setListError("Those aren’t PDFs. Look for files whose names end in “.pdf”.");
      return;
    }
    const leftOut = files.filter((f) => !pdfs.includes(f)).map((f) => `“${f.name}”`);
    setListError(leftOut.length > 0 ? `Left out ${leftOut.join(", ")}, because only PDFs can be fixed.` : null);
    const added: QueueItem[] = pdfs.map((file) => ({
      id: nextIdRef.current++,
      file,
      state: "queued",
    }));
    update((prev) => [...prev, ...added]);
    setPump((p) => p + 1);
  }

  const hasActive = items.some((q) => q.state === "queued" || q.state === "uploading");

  function cancelQueue() {
    // Abort whatever request is in flight; mark everything still queued as
    // cancelled so the loop has nothing left to pick up.
    controllerRef.current?.abort();
    update((prev) =>
      prev.map((q) => (q.state === "queued" ? { ...q, state: "cancelled" } : q))
    );
  }

  function removeItem(id: number) {
    update((prev) => prev.filter((q) => q.id !== id || q.state === "uploading"));
  }

  function clearFinished() {
    update((prev) => prev.filter((q) => q.state === "queued" || q.state === "uploading"));
  }

  const readyCount = items.filter((q) => q.jobStatus === "complete").length;

  return (
    // A div, not a <section>: the upload page wraps this component in its
    // own named region ("Batch Upload"), and a named <section> here would
    // nest a second region with the same name — an axe landmark-unique
    // violation, found by the landing page's a11y test.
    <div>

      {items.length === 0 ? (
        <DropZone accept="application/pdf,.pdf" multiple onFiles={addFiles}>
          <span><span className="link">Choose your PDFs</span>, as many as you like</span>
        </DropZone>
      ) : (
        <div className="overflow-hidden rounded border border-border bg-surface-panel">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2.5">
            <p className="text-xs font-semibold text-text-secondary" aria-live="polite">
              {readyCount} of {items.length} ready. They are fixed one at a time.
            </p>
            <div className="flex items-center gap-2">
              {hasActive && (
                <button
                  type="button"
                  onClick={cancelQueue}
                  className="rounded border border-danger/40 px-3 py-1 text-xs font-medium text-danger hover:bg-danger/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Stop the rest
                </button>
              )}
              {!hasActive && items.length > 0 && (
                <button
                  type="button"
                  onClick={clearFinished}
                  className="rounded border border-border px-3 py-1 text-xs font-medium text-text-secondary hover:bg-hover-row focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Clear list
                </button>
              )}
            </div>
          </div>
          <ul className="divide-y divide-border">
            {items.map((q) => (
              <li key={q.id} className="rise flex items-center justify-between gap-3 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-text-primary">{q.file.name}</p>
                  <p className="text-xs text-text-secondary">
                    {formatBytes(q.file.size)}
                    {q.state === "error" && q.error ? `: ${q.error}` : ""}
                    {q.jobStatus === "failed" && ". Roarly couldn’t read this one. The file may be damaged."}
                    {q.state === "cancelled" && ". Taken out of the line. If Roarly had already started on it, it may still finish."}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {(q.state === "uploading" || q.jobStatus === "processing") && (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-accent border-t-transparent" aria-hidden="true" />
                  )}
                  <span
                    className={`text-xs font-semibold ${
                      q.jobStatus === "complete"
                        ? "text-success"
                        : q.state === "error" || q.jobStatus === "failed"
                          ? "text-danger"
                          : "text-text-secondary"
                    }`}
                  >
                    {q.jobStatus ? JOB_LABEL[q.jobStatus] : STATE_LABEL[q.state]}
                  </span>
                  {q.jobId && (
                    <Link
                      href={`/documents/${q.jobId}`}
                      className="rounded border border-border px-2 py-0.5 text-xs font-medium text-accent hover:bg-hover-row focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      Open →
                    </Link>
                  )}
                  {(q.state === "queued" || q.state === "error" || q.state === "cancelled" || q.state === "done") && (
                    <button
                      type="button"
                      onClick={() => removeItem(q.id)}
                      aria-label={`Remove ${q.file.name} from the list`}
                      className="text-xs text-text-secondary hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent rounded"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div className="border-t border-border px-4 py-2.5">
            <DropZone accept="application/pdf,.pdf" multiple onFiles={addFiles} className="p-3">
              <span className="link">Add more PDFs</span>
            </DropZone>
          </div>
        </div>
      )}

      {listError && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {listError}
        </p>
      )}
    </div>
  );
}
