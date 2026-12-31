"use client";

import { IN_BROWSER } from "@/lib/engine";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { api, DEMO_JOB_ID, type JobStatus, type JobSummary } from "@/lib/api";
import { transition } from "@/lib/motion";
import { JobStatusBadge } from "@/components/Badge";
import { LionMark } from "@/components/brand/Logo";
import { LivelyLion } from "@/components/play/LivelyLion";

// Every processed document with its counts and a link into its workspace.
// Polls every 3s while any job is queued/processing so counts fill in live,
// then stops.

type StatusFilter = "all" | JobStatus;
type SortKey = "newest" | "oldest" | "name";

const STATUS_FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "queued", label: "Waiting" },
  { id: "processing", label: "Being read" },
  { id: "complete", label: "Ready" },
  { id: "failed", label: "Didn’t work" },
];

const SORTS: { id: SortKey; label: string }[] = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "name", label: "Name (A–Z)" },
];

const POLL_INTERVAL_MS = 3000;
const PAGE = "mx-auto max-w-5xl px-5 py-14 sm:px-8";

const isRunning = (job: JobSummary) => job.status === "queued" || job.status === "processing";
const count = (n: number | null, noun: string) => (!n ? null : `${n} ${noun}${n === 1 ? "" : "s"}`);

/** Two copies of one file are told apart by the hour they were added. */
function added(iso: string): string {
  const when = new Date(iso);
  return when.toDateString() === new Date().toDateString()
    ? `Today, ${when.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`
    : when.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function DocumentRow({ job, index, onDelete }: { job: JobSummary; index: number; onDelete: () => void }) {
  const facts = [
    count(job.page_count, "page"),
    count(job.heading_count, "heading"),
    count(job.image_count, "picture"),
    count(job.footnote_count, "footnote"),
  ].filter(Boolean);
  return (
    <li
      className="rise group relative flex items-center gap-4 max-sm:gap-2.5 border-b border-border-strong/60 py-5 transition-colors hover:bg-surface-panel sm:px-3"
      style={{ "--i": index, viewTransitionName: `doc-${job.job_id}` } as CSSProperties}
    >
      <LionMark speaking={job.status === "processing"} className="h-9 w-9" />
      <div className="min-w-0 flex-1">
        {/* The whole row is the link's target; Delete sits above it. */}
        <Link
          href={`/documents/${job.job_id}`}
          className="line-clamp-2 text-lg [overflow-wrap:anywhere] sm:line-clamp-1 font-bold text-text-primary after:absolute after:inset-0"
          title={job.filename}
        >
          {job.filename}
        </Link>
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-text-secondary">
          <time dateTime={job.created_at} className="sm:hidden">{added(job.created_at)}</time>
          <span className="max-sm:hidden">{facts.length > 0 ? facts.join(", ") : isRunning(job) ? "Being read now" : "No details recorded"}</span>
          {!!job.error_count && <span className="font-bold text-danger">{count(job.error_count, "thing")} to fix</span>}
        </p>
      </div>
      <time dateTime={job.created_at} className="hidden shrink-0 text-sm text-text-secondary sm:block">
        {added(job.created_at)}
      </time>
      <JobStatusBadge status={job.status} />
      <button
        type="button"
        onClick={onDelete}
        disabled={isRunning(job)}
        title={isRunning(job) ? "You can delete this once it has been read" : undefined}
        aria-label={`Delete ${job.filename}`}
        className="relative z-10 shrink-0 rounded-lg px-2.5 py-2 text-sm font-semibold text-text-secondary hover:bg-danger/10 hover:text-danger disabled:opacity-40"
      >
        Delete
      </button>
    </li>
  );
}

function ListSkeleton() {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">Loading documents…</span>
      {[0, 1, 2].map((i) => <div key={i} className="skeleton h-[4.75rem]" />)}
    </div>
  );
}

export default function DocumentsDashboard() {
  const [jobs, setJobs] = useState<JobSummary[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");
  const [doomed, setDoomed] = useState<JobSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    async function poll() {
      try {
        const list = await api.listDocuments();
        if (cancelled) return;
        setJobs(list);
        setLoadError(null);
        if (list.some(isRunning)) timer = setTimeout(poll, POLL_INTERVAL_MS);
      } catch {
        if (cancelled) return;
        // First load failed: say so. A later failure after a successful
        // load keeps showing the last good list — a transient blip should
        // not blank the dashboard.
        setLoadError("Your documents can't be shown because Roarly isn't answering. This page keeps trying.");
        timer = setTimeout(poll, POLL_INTERVAL_MS);
      }
    }

    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (jobs ?? [])
      .filter((job) => (statusFilter === "all" || job.status === statusFilter) && job.filename.toLowerCase().includes(q))
      .sort((a, b) => {
        if (sort === "name") return a.filename.localeCompare(b.filename);
        const age = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        return sort === "newest" ? -age : age;
      });
  }, [jobs, statusFilter, query, sort]);

  function askToDelete(job: JobSummary) {
    setDeleteError(null);
    setDoomed(job);
    dialogRef.current?.showModal();
  }

  async function confirmDelete() {
    if (!doomed) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteDocument(doomed.job_id);
      dialogRef.current?.close();
      transition(() => setJobs((prev) => prev?.filter((j) => j.job_id !== doomed.job_id) ?? null));
      setAnnouncement(`${doomed.filename} was deleted.`);
      // The button that opened the dialog is gone; keep the keyboard on the page.
      headingRef.current?.focus();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "The document could not be deleted.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className={PAGE}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 ref={headingRef} tabIndex={-1} className="display text-5xl outline-none sm:text-6xl">My documents</h1>
        <Link href="/" className="btn btn-primary">Add a document</Link>
      </div>
      <p role="status" className="sr-only">{announcement}</p>
      {IN_BROWSER && <p className="mt-4 max-w-[60ch] text-text-secondary">Kept in this browser, on this computer. Nobody else can see them. Download what you want to keep, because clearing your browser’s data removes them.</p>}

      {!!jobs?.length && (
        <section aria-label="Find a document" className="mb-3 mt-9">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find by name"
            aria-label="Find a document by name"
            className="field w-full max-w-md"
          />
          <details className="mt-2">
            <summary className="w-fit cursor-pointer select-none py-1.5 text-[0.9375rem] font-bold underline underline-offset-4">
              Sort, or show only some
            </summary>
            <div className="flex flex-wrap gap-x-8 gap-y-3 pb-3 pt-2">
              <label className="font-bold">
                Show
                <select value={statusFilter} onChange={(e) => transition(() => setStatusFilter(e.target.value as StatusFilter))} className="field ml-2 font-normal">
                  {STATUS_FILTERS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
                </select>
              </label>
              <label className="font-bold">
                Sort
                <select value={sort} onChange={(e) => transition(() => setSort(e.target.value as SortKey))} className="field ml-2 font-normal">
                  {SORTS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                </select>
              </label>
            </div>
          </details>
        </section>
      )}

      {loadError && (
        <p role="alert" className="mb-5 rounded-lg bg-danger/10 px-4 py-3 text-[0.9375rem] font-semibold text-danger">{loadError}</p>
      )}
      {jobs === null && !loadError && <ListSkeleton />}

      {jobs?.length === 0 && (
        <div className="mt-14 grid items-end gap-x-12 gap-y-8 md:grid-cols-[19rem_1fr]">
          <LivelyLion className="w-60 md:w-full" />
          <div className="pb-4">
            <h2 className="display text-3xl">Nothing to read yet.</h2>
            <p className="mt-3 max-w-[44ch] text-lg text-text-secondary">
              The lion is ready when you are. Add a PDF and it will wait for you here, or open ours to see what happens.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-3">
              <Link href="/" className="btn btn-primary">Add your first PDF</Link>
              <Link href={`/documents/${DEMO_JOB_ID}`} className="link">Look at ours first</Link>
            </div>
          </div>
        </div>
      )}
      {!!jobs?.length && visible.length === 0 && (
        <p className="mt-6 text-lg text-text-secondary">Nothing by that name. Try fewer letters, or show everything.</p>
      )}
      {visible.length > 0 && (
        <ul aria-label="Documents" className="border-t-2 border-text-primary">
          {visible.map((job, i) => (
            <DocumentRow key={job.job_id} job={job} index={i} onDelete={() => askToDelete(job)} />
          ))}
        </ul>
      )}

      <dialog
        ref={dialogRef}
        aria-labelledby="delete-heading"
        className="m-auto w-[min(30rem,calc(100vw-2rem))] border-2 border-text-primary bg-surface-panel p-7 text-text-primary shadow-2xl"
      >
        <h2 id="delete-heading" className="display text-2xl">Delete this document?</h2>
        <p className="mt-3 break-words font-semibold">{doomed?.filename}</p>
        <p className="mt-2 text-text-secondary">
          The PDF, the Word file and every answer you gave will be gone for good. Files you already downloaded are yours to keep.
        </p>
        {deleteError && <p role="alert" className="mt-3 rounded-lg bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">{deleteError}</p>}
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" className="btn btn-quiet" onClick={() => dialogRef.current?.close()}>Keep it</button>
          <button type="button" className="btn btn-danger" onClick={confirmDelete} disabled={deleting}>
            {deleting ? "Deleting…" : "Delete document"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
