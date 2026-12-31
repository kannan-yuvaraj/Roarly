"use client";

import { useId, useState } from "react";
import { api, type AiStatus, type CorrectionItem, type ImageItem, type ReviewAction, type TableItem } from "@/lib/api";
import { CorrectionHistoryList } from "@/components/CorrectionHistoryList";
import { parseCorrectionPayload } from "@/lib/correctionPreview";
import { useReviewAction } from "@/lib/hooks/useReviewAction";
import { askFix, describeTable, LANGUAGES, languageName, explainFix, writtenDescription, type Question } from "@/lib/questions";
import { toolFor, typeWord } from "@/lib/plainWords";
import { useDocumentDispatch } from "@/lib/store/DocumentDataContext";

const H = "display text-[1.75rem] leading-tight text-text-primary sm:text-[2rem]";
const HELP = "mt-3 max-w-[52ch] text-lg text-text-secondary";

/** Runs one save at a time and puts a failure next to the question. */
function useSave() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save(work: () => Promise<unknown>) {
    setSaving(true);
    setError(null);
    try {
      await work();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That wasn’t saved. Please try again.");
    } finally {
      setSaving(false);
    }
  }
  return { saving, error, save };
}

export function QuestionCard({ question, jobId, aiStatus, onLater, onOpenTools }: {
  question: Question;
  jobId: string;
  aiStatus: AiStatus | null;
  onLater: () => void;
  onOpenTools: (view: string) => void;
}) {
  const later = (
    <button type="button" onClick={onLater} className="link min-h-11">
      Not sure, come back to it
    </button>
  );
  switch (question.kind) {
    case "language":
      return <LanguageQuestion suggested={question.suggested} jobId={jobId} later={later} />;
    case "title":
      return <TitleQuestion suggested={question.suggested} jobId={jobId} later={later} />;
    case "picture":
      return <PictureQuestion image={question.image} jobId={jobId} aiStatus={aiStatus} later={later} />;
    case "table":
      return <TableQuestion table={question.table} suggested={question.suggested} jobId={jobId} later={later} onOpenTools={onOpenTools} />;
    case "fix":
      return <FixQuestion correction={question.correction} jobId={jobId} later={later} onOpenTools={onOpenTools} />;
  }
}

function Failure({ message }: { message: string | null }) {
  return message && <p role="alert" className="mt-4 border-l-4 border-danger py-1 pl-4 font-semibold text-danger">{message}</p>;
}

function useDetails(jobId: string) {
  const dispatch = useDocumentDispatch();
  const { refreshIntelligence } = useReviewAction(jobId);
  return async (body: { language: string } | { title: string }) => {
    dispatch({ type: "UPDATE_METADATA", metadata: await api.updateMetadata(jobId, body) });
    void refreshIntelligence();
  };
}

function LanguageQuestion({ suggested, jobId, later }: { suggested: string; jobId: string; later: React.ReactNode }) {
  const [language, setLanguage] = useState(suggested);
  const { saving, error, save } = useSave();
  const update = useDetails(jobId);
  const id = useId();
  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(() => update({ language })); }}>
      <h2 className={H}><label htmlFor={id}>{suggested ? `Is this in ${languageName(suggested).split(" (")[0]}?` : "What language is this document in?"}</label></h2>
      <p className={HELP}>
        {suggested ? "It looks that way to Roarly. " : ""}The answer picks the voice, and French read by an English voice is hard going.
      </p>
      <select id={id} value={language} onChange={(e) => setLanguage(e.target.value)} className="field mt-6 min-h-12 w-full max-w-sm">
        <option value="">Choose a language</option>
        {LANGUAGES.map((code) => <option key={code} value={code}>{languageName(code)}</option>)}
      </select>
      <Failure message={error} />
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <button type="submit" disabled={!language || saving} className="btn btn-primary min-h-12 px-7">{saving ? "Saving…" : suggested && language === suggested ? "Yes, that’s right" : "Save"}</button>
        {later}
      </div>
    </form>
  );
}

function TitleQuestion({ suggested, jobId, later }: { suggested: string; jobId: string; later: React.ReactNode }) {
  const [title, setTitle] = useState(suggested);
  const { saving, error, save } = useSave();
  const update = useDetails(jobId);
  const id = useId();
  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(() => update({ title: title.trim() })); }}>
      <h2 className={H}><label htmlFor={id}>{suggested ? "Is this what it’s called?" : "What is this document called?"}</label></h2>
      <p className={HELP}>
        It is the first thing a listener hears when they open it. {suggested ? "Roarly took this from the front page, so change it if it’s wrong." : "Copy it from the front page."}
      </p>
      <input id={id} type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="field mt-6 min-h-12 w-full" />
      <Failure message={error} />
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <button type="submit" disabled={!title.trim() || saving} className="btn btn-primary min-h-12 px-7">{saving ? "Saving…" : suggested && title === suggested ? "Yes, that’s right" : "Save"}</button>
        {later}
      </div>
    </form>
  );
}

function PictureQuestion({ image, jobId, aiStatus, later }: { image: ImageItem; jobId: string; aiStatus: AiStatus | null; later: React.ReactNode }) {
  const dispatch = useDocumentDispatch();
  const { refreshIntelligence } = useReviewAction(jobId);
  const { saving, error, save } = useSave();
  const suggested = image.figure?.alt_text_status === "ai_generated" ? (image.figure.ai_description ?? image.figure.alt_text ?? "") : "";
  const [text, setText] = useState(suggested || writtenDescription(image));
  const [seenSuggestion, setSeenSuggestion] = useState(suggested);
  if (seenSuggestion !== suggested) {
    setSeenSuggestion(suggested);
    if (suggested) setText(suggested);
  }
  const id = useId();

  const review = (action: ReviewAction, altText?: string) =>
    save(async () => {
      dispatch({ type: "UPDATE_IMAGE", image: await api.reviewImage(jobId, image.image_id, action, altText) });
      void refreshIntelligence();
    });
  const describe = () => save(async () => dispatch({ type: "UPDATE_IMAGE", image: await api.generateAltText(jobId, image.image_id) }));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        // "edit" would only store a draft and ask again.
        void review("approve", text.trim());
      }}
    >
      <h2 className={H}>{suggested ? "Does this describe the picture?" : "What does this picture show?"}</h2>
      <p className={HELP}>
        {suggested
          ? "Roarly wrote this. Change any words that are wrong, then save it."
          : "Say it as you would to a friend on the phone. A sentence or two is plenty."}
        {!suggested && image.figure?.caption && ` The page calls it “${image.figure.caption}”.`}
      </p>
      {image.url && (
        <div className="mt-5 flex max-h-72 justify-center overflow-hidden border border-border bg-white p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={api.fileUrl(image.url)} alt={`The picture on page ${image.page_number}, waiting for a description`} className="max-h-64 max-w-full object-contain" />
        </div>
      )}
      <label htmlFor={id} className="mt-5 block font-bold">Description</label>
      <textarea id={id} rows={4} value={text} onChange={(e) => setText(e.target.value)} className="field mt-1 w-full leading-relaxed" />
      <Failure message={error} />
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="submit" disabled={!text.trim() || saving} className="btn btn-primary min-h-12 px-7">{saving ? "Working…" : "Save description"}</button>
        <button type="button" disabled={saving} onClick={() => review("mark_decorative")} className="btn btn-quiet min-h-12">It&apos;s just decoration</button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-6">
        {later}
        <details className="min-w-0">
          <summary className="link inline-flex min-h-11 cursor-pointer items-center">More options</summary>
          <div className="flex flex-wrap gap-x-6 gap-y-1 pb-2">
            {aiStatus?.available ? (
              <button type="button" disabled={saving} onClick={describe} className="link min-h-10">
                {suggested ? "Write a different one" : "Write one for me (2 to 3 minutes)"}
              </button>
            ) : (
              <p className="py-2 text-sm text-text-secondary">Roarly can&apos;t write descriptions on this server at the moment.</p>
            )}
            <button type="button" disabled={saving} onClick={() => review("mark_complex")} className="link min-h-10">It needs a longer explanation</button>
            <button type="button" disabled={saving} onClick={() => review("skip")} className="link min-h-10">Leave it without one</button>
          </div>
        </details>
      </div>
    </form>
  );
}

function TableQuestion({ table, suggested, jobId, later, onOpenTools }: { table: TableItem; suggested: string; jobId: string; later: React.ReactNode; onOpenTools: (view: string) => void }) {
  const dispatch = useDocumentDispatch();
  const { refreshIntelligence } = useReviewAction(jobId);
  const { saving, error, save } = useSave();
  const [title, setTitle] = useState(suggested);
  const [summary, setSummary] = useState(table.summary || describeTable(table));
  const id = useId();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save(async () => {
          dispatch({ type: "UPDATE_TABLE", table: await api.reviewTable(jobId, table.table_id, { caption: title.trim(), summary: summary.trim() }) });
          void refreshIntelligence();
        });
      }}
    >
      <p className="font-bold text-text-secondary">Table, page {table.page_number}</p>
      <h2 className={`${H} mt-1`}>What is this table about?</h2>
      <p className={HELP}>People hear this before the numbers start, so they can decide whether to listen on or skip it.</p>
      <label htmlFor={id} className="mt-6 block font-bold">A title</label>
      <input id={id} type="text" value={title} onChange={(e) => setTitle(e.target.value)} className="field mt-1 min-h-12 w-full" />
      <label htmlFor={`${id}-s`} className="mt-4 block font-bold">What’s in it</label>
      <textarea id={`${id}-s`} rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} className="field mt-1 w-full leading-relaxed" />
      <Failure message={error} />
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <button type="submit" disabled={!title.trim() || !summary.trim() || saving} className="btn btn-primary min-h-12 px-7">{saving ? "Saving…" : "Save"}</button>
        {later}
        <button type="button" onClick={() => onOpenTools("tables")} className="link min-h-11">The table itself is wrong</button>
      </div>
    </form>
  );
}

function Value({ raw }: { raw: string }) {
  const preview = parseCorrectionPayload(raw);
  if (!preview) return <>{raw.trim() || "Nothing"}</>;
  return (
    <dl className="space-y-1">
      {preview.fields.map((field) => (
        <div key={field.label}>
          <dt className="inline font-bold">{field.label}: </dt>
          <dd className="inline">{field.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function FixQuestion({ correction, jobId, later, onOpenTools }: { correction: CorrectionItem; jobId: string; later: React.ReactNode; onOpenTools: (view: string) => void }) {
  const { review } = useReviewAction(jobId);
  const { saving, error, save } = useSave();
  const suggests = correction.suggested_value.trim() !== "";
  return (
    <div>
      <p className="font-bold text-text-secondary">
        {typeWord(correction.object_type)}
        {correction.page_number !== null && `, page ${correction.page_number}`}
      </p>
      <h2 className={`${H} mt-1`}>{suggests ? askFix(correction) : "Could you check this one?"}</h2>
      {suggests ? (
        <dl className="mt-6 divide-y divide-border border-y border-border text-lg">
          <div className="grid gap-x-6 py-4 sm:grid-cols-[8.5rem_1fr]">
            <dt className="font-bold text-text-secondary">Now</dt>
            <dd className="min-w-0 [overflow-wrap:anywhere]"><Value raw={correction.current_value} /></dd>
          </div>
          <div className="grid gap-x-6 py-4 sm:grid-cols-[8.5rem_1fr]">
            <dt className="font-bold text-text-secondary">Roarly suggests</dt>
            <dd className="min-w-0 font-bold [overflow-wrap:anywhere]"><Value raw={correction.suggested_value} /></dd>
          </div>
        </dl>
      ) : (
        <p className={HELP}>{explainFix(correction)}</p>
      )}
      <Failure message={error} />
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button type="button" disabled={saving} onClick={() => save(() => review(correction, "accept"))} className="btn btn-primary min-h-12 px-7">
          {saving ? "Saving…" : suggests ? "Yes, change it" : "It’s fine"}
        </button>
        {suggests ? (
          <button type="button" disabled={saving} onClick={() => save(() => review(correction, "reject"))} className="btn btn-quiet min-h-12">
            No, leave it as it is
          </button>
        ) : (
          <button type="button" onClick={() => onOpenTools(toolFor(correction.object_type))} className="btn btn-quiet min-h-12">
            It needs fixing
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-start gap-x-6">
        {later}
        <details className="min-w-0 flex-1 basis-56 open:basis-full">
          <summary className="link inline-flex min-h-11 cursor-pointer items-center">More options</summary>
          <p className="mb-3 text-text-secondary">Type your own version, leave a note, or see why Roarly is asking.</p>
          <CorrectionHistoryList corrections={[correction]} jobId={jobId} onUpdated={() => undefined} />
        </details>
      </div>
    </div>
  );
}
