"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api, ApiError, type LearningInsights, type LearningRule } from "@/lib/api";
import { codeWords, typeWord } from "@/lib/plainWords";

// What Roarly has learned from remediators (docs/LEARNING_LOOP.md): their
// verdicts on its proposals, the edits they made in the workspace, and the
// changes they made in Word after export. Everything is advice for a person;
// nothing on this page changes what the pipeline does.

const RECOMMENDATION_LABEL: Record<string, string> = {
  candidate_auto_apply: "Could be done without asking",
  approaching_auto_apply: "Nearly ready to do without asking",
  candidate_retire: "Could stop suggesting this",
  improve_proposed_value: "Right idea, wrong wording",
  revisit_auto_apply: "Should go back to asking",
  auto_apply_holding: "Doing well without asking",
  collect_more: "Too early to say",
  keep_asking: "Keep asking",
};

const SECTION = "border-t border-border-strong/60 py-7";
const H2 = "display mb-4 text-2xl text-text-primary";
const TH = "px-3 py-2 text-left text-sm font-bold text-text-secondary";
const TD = "px-3 py-3 align-top text-[0.9375rem] text-text-primary";

function percent(share: number | null): string {
  return share === null ? "—" : `${Math.round(share * 100)}%`;
}

function Precision({ rule }: { rule: LearningRule }) {
  if (rule.precision === null) return <span className="text-text-secondary">—</span>;
  return (
    <span>
      {percent(rule.precision)}{" "}
      <span className="text-xs text-text-secondary">
        ({percent(rule.precision_low)}–{percent(rule.precision_high)})
      </span>
    </span>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-text-secondary">{children}</p>;
}

export default function InsightsPage() {
  const [insights, setInsights] = useState<LearningInsights | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getLearningInsights()
      .then((result) => {
        if (!cancelled) setInsights(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "This can't be loaded because Roarly isn't answering. Try again in a moment.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const totals = insights?.decisions.totals;
  const after = insights?.after_export;

  return (
    <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8">
      <section className="pb-8">
        <div>
          <h1 className="display max-w-[14ch] text-5xl sm:text-6xl">What Roarly has learned</h1>
          <p className="mt-3 max-w-[62ch] text-lg text-text-secondary">
            Every answer you give teaches Roarly something. This page is only a record: nothing here changes how
            documents are processed.
          </p>
        </div>
      </section>

      {error && (
        <p role="alert" className="rounded-lg bg-danger/10 px-4 py-3 text-[0.9375rem] font-semibold text-danger">
          {error}
        </p>
      )}
      {!insights && !error && (
        <div role="status" className="space-y-4">
          <span className="sr-only">Reading every document&apos;s decisions…</span>
          {[0, 1, 2].map((i) => <div key={i} className="skeleton h-40" />)}
        </div>
      )}

      {insights && totals && after && (
        <>
          <p className="pb-7 text-lg" aria-live="polite">
            {totals.documents} documents read, {totals.proposals} suggestions made, {totals.human_edits} changes made by people,{" "}
            {after.documents} finished Word files compared
            {after.mean_kept_share !== null && ` (on average ${percent(after.mean_kept_share)} kept unchanged)`}
          </p>

          <section aria-labelledby="insights-priorities" className={SECTION}>
            <h2 id="insights-priorities" className={H2}>
              What it should get better at
            </h2>
            {insights.priorities.length > 0 ? (
              <ol className="list-decimal space-y-3 pl-5 text-base text-text-primary">
                {insights.priorities.map((priority, index) => (
                  <li key={index}>{priority.message}</li>
                ))}
              </ol>
            ) : (
              <Empty>Nothing yet. It learns as you answer questions.</Empty>
            )}
          </section>

          <details className="border-t border-border-strong/60 py-6">
            <summary className="cursor-pointer select-none text-lg font-bold underline underline-offset-4">Show me the numbers</summary>
            <div className="mt-6">
          <section aria-labelledby="insights-after-export" className={SECTION}>
            <h2 id="insights-after-export" className={H2}>
              What people changed in Word afterwards
            </h2>
            {after.categories.length > 0 ? (
              <div className="overflow-x-auto"><table className="w-full">
                <caption className="sr-only">What people changed in Word afterwards, by kind</caption>
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className={TH}>Change</th>
                    <th scope="col" className={TH}>Times</th>
                    <th scope="col" className={TH}>Documents</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {after.categories.map((c) => (
                    <tr key={`${c.category}-${c.object_type}`}>
                      <td className={TD}>People {c.phrase}</td>
                      <td className={TD}>{c.count}</td>
                      <td className={TD}>{c.documents}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            ) : (
              <Empty>Nobody has brought a finished Word file back yet. You can do that under All tools, Finish and download.</Empty>
            )}
            {after.word_substitutions.length > 0 && (
              <>
                <h3 className="mb-2 mt-5 text-sm font-bold text-text-secondary">Repeated word fixes</h3>
                <ul className="flex flex-wrap gap-2">
                  {after.word_substitutions.map((s) => (
                    <li key={`${s.from}→${s.to}`} className="rounded bg-surface-elevated px-2 py-1 text-xs text-text-primary">
                      <del>{s.from}</del> → <ins className="no-underline">{s.to}</ins> × {s.count}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {after.checklist_fixed_by_remediators.length > 0 && (
              <>
                <h3 className="mb-2 mt-5 text-sm font-bold text-text-secondary">Checks fixed by hand</h3>
                <ul className="space-y-1 text-sm text-text-primary">
                  {after.checklist_fixed_by_remediators.map((item) => (
                    <li key={item.item_id}>
                      {item.requirement} <span className="text-xs text-text-secondary">({item.documents} documents)</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section aria-labelledby="insights-rules" className={SECTION}>
            <h2 id="insights-rules" className={H2}>
              How people answered Roarly&apos;s suggestions
            </h2>
            {insights.decisions.rules.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <caption className="sr-only">How people answered each kind of suggestion</caption>
                  <thead>
                    <tr className="border-b border-border">
                      <th scope="col" className={TH}>Kind of suggestion</th>
                      <th scope="col" className={TH}>Answers</th>
                      <th scope="col" className={TH}>Said yes (likely range)</th>
                      <th scope="col" className={TH}>Reworded</th>
                      <th scope="col" className={TH}>Done without asking / undone</th>
                      <th scope="col" className={TH}>What that means</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {insights.decisions.rules.map((rule) => (
                      <tr key={`${rule.object_type}-${rule.reason_code}`}>
                        <td className={TD}>
                          {typeWord(rule.object_type)}: {codeWords(rule.reason_code)}
                          <span className="block font-mono text-xs text-text-secondary">{rule.reason_code}</span>
                        </td>
                        <td className={TD}>{rule.decided}</td>
                        <td className={TD}>
                          <Precision rule={rule} />
                        </td>
                        <td className={TD}>{percent(rule.edit_share)}</td>
                        <td className={TD}>
                          {rule.auto_applied} / {rule.counts.auto_undone ?? 0}
                        </td>
                        <td className={TD}>
                          {RECOMMENDATION_LABEL[rule.recommendation] ?? rule.recommendation}
                          <span className="block text-xs text-text-secondary">{rule.rationale}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty>Nobody has answered a suggestion yet.</Empty>
            )}
          </section>

          <section aria-labelledby="insights-human-edits" className={SECTION}>
            <h2 id="insights-human-edits" className={H2}>
              Things people fixed that Roarly missed
            </h2>
            {insights.decisions.human_edits.length > 0 ? (
              <ul className="space-y-3">
                {insights.decisions.human_edits.map((edit) => (
                  <li key={`${edit.object_type}-${edit.reason_code}`} className="text-sm text-text-primary">
                    {typeWord(edit.object_type)}: {codeWords(edit.reason_code)}, {edit.count} {edit.count === 1 ? "time" : "times"} in{" "}
                    {edit.documents} {edit.documents === 1 ? "document" : "documents"} <span className="font-mono text-xs text-text-secondary">{edit.reason_code}</span>
                    {edit.top_changes.length > 0 && (
                      <span className="block text-xs text-text-secondary">
                        Most often: {edit.top_changes.map((c) => `${c.from} → ${c.to} (${c.count})`).join(", ")}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>None yet.</Empty>
            )}
          </section>

          {insights.reviewed_documents.length > 0 && (
            <section aria-labelledby="insights-reviewed" className={SECTION}>
              <h2 id="insights-reviewed" className={H2}>
                Finished documents compared
              </h2>
              <ul className="divide-y divide-border">
                {insights.reviewed_documents.map((doc) => (
                  <li key={doc.job_id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <Link
                      href={`/documents/${doc.job_id}`}
                      className="rounded text-text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      {doc.filename || doc.job_id}
                    </Link>
                    <span className="text-xs text-text-secondary">
                      {percent(doc.kept_share)} kept · {doc.edits} edits
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
            <a href={api.learningDatasetUrl()} className="link">Download the data (JSONL)</a>
            </div>
          </details>
        </>
      )}
    </div>
  );
}
