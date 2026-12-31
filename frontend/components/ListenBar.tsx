"use client";

import { useEffect, useMemo, useState } from "react";
import { LionMark } from "@/components/brand/Logo";
import { SpokenLine } from "@/components/SpokenLine";
import { IconWarningTriangle } from "@/components/icons";
import { canSpeak, useNarrator } from "@/lib/hooks/useNarrator";
import { usePersistedState } from "@/lib/hooks/usePersistedState";
import { splitForSpeech, toPassages, type Passage } from "@/lib/listen";
import { selectImages, selectPageLabels, useDocumentData } from "@/lib/store/DocumentDataContext";
import { useMarkdownViewport } from "@/lib/store/MarkdownViewportContext";
import { usePdfViewport } from "@/lib/store/PdfViewportContext";

const RATES = [0.75, 1, 1.25, 1.5, 2, 3];

function useVoices(): SpeechSynthesisVoice[] {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  useEffect(() => {
    if (!canSpeak()) return;
    const load = () => setVoices(speechSynthesis.getVoices());
    const timer = setTimeout(load, 0);
    speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      clearTimeout(timer);
      speechSynthesis.removeEventListener("voiceschanged", load);
    };
  }, []);
  return voices;
}

/** Listen: hear the finished document in the order, and in the words, a screen
 *  reader would use. The PDF and Markdown panes follow along, and the places
 *  where a listener would be left guessing are collected as gaps. */
export function ListenBar({ onClose }: { onClose?: () => void }) {
  const state = useDocumentData();
  const { jumpToLine } = useMarkdownViewport();
  const { setPageNumber } = usePdfViewport();
  const voices = useVoices();
  const [rate, setRate] = usePersistedState<number>("roarly-listen-rate", 1);
  const [voiceURI, setVoiceURI] = usePersistedState<string>("roarly-listen-voice", "");
  const [captionsOnly, setCaptionsOnly] = usePersistedState<boolean>("roarly-listen-captions", false);
  const [showGaps, setShowGaps] = useState(false);
  const [showOptions, setShowOptions] = useState(false);

  const passages = useMemo(() => {
    const labels = selectPageLabels(state);
    return toPassages(state.markdown, {
      decorativeImages: new Set(
        selectImages(state).filter((i) => i.figure?.alt_text_status === "decorative").map((i) => i.image_id)
      ),
      pageForLabel: (label) =>
        (labels.find((p) => p.page_label === label) ??
          labels.find((p) => p.page_label === null && String(p.page_number) === label))?.page_number ?? null,
    });
  }, [state]);

  // The speech engine works in sentences; the panes and buttons in passages.
  const chunks = useMemo(
    () => passages.flatMap((passage, i) => splitForSpeech(passage.text).map((text) => ({ text, passage: i }))),
    [passages]
  );
  const lines = useMemo(() => chunks.map((c) => c.text), [chunks]);
  const { index, char, playing, setPlaying, seek, engineFailed } = useNarrator(lines, {
    muted: captionsOnly,
    rate,
    voiceURI,
    lang: state.metadata?.language ?? undefined,
  });

  const chunk = chunks[Math.min(index, chunks.length - 1)];
  const position = chunk?.passage ?? 0;
  const passage: Passage | undefined = passages[position];
  const gaps = useMemo(() => passages.map((p, i) => ({ ...p, i })).filter((p) => p.problem), [passages]);

  useEffect(() => {
    if (!passage) return;
    jumpToLine(passage.line);
    if (passage.page !== null) setPageNumber(passage.page);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- follow the passage, not the callbacks' identities
  }, [passage?.line, passage?.page]);

  const goTo = (target: number) => {
    const found = chunks.findIndex((c) => c.passage === Math.max(0, Math.min(passages.length - 1, target)));
    if (found >= 0) seek(found);
  };
  const goToHeading = (step: 1 | -1) => {
    for (let i = position + step; i >= 0 && i < passages.length; i += step) {
      if (passages[i].kind === "heading") return goTo(i);
    }
  };

  if (passages.length === 0) {
    return (
      <section aria-label="Listen" className="view-in flex items-center gap-4 border-t border-border bg-surface-panel px-4 py-3 text-sm">
        <p>There is nothing to read aloud in this document yet.</p>
        {onClose && <button type="button" onClick={onClose} className="btn btn-quiet ml-auto">Close</button>}
      </section>
    );
  }

  const round = "flex h-12 min-w-12 items-center justify-center border-2 border-border-strong px-3 font-bold hover:border-text-primary hover:bg-hover-row";
  const language = state.metadata?.language;

  return (
    <section aria-label="Listen" className="toast-in relative shrink-0 border-t border-border bg-surface-panel">
      {showGaps && (
        <div id="listen-gaps" className="view-in absolute bottom-full right-0 z-30 max-h-[50vh] w-full max-w-lg overflow-y-auto border border-border bg-surface-panel p-3 shadow-2xl sm:right-3">
          <h2 className="px-2 pb-2 text-base font-bold">Where a listener might get lost</h2>
          <ul>
            {gaps.map((gap) => (
              <li key={gap.i}>
                <button
                  type="button"
                  onClick={() => {
                    goTo(gap.i);
                    setShowGaps(false);
                  }}
                  className="w-full rounded-lg px-2 py-2 text-left text-sm hover:bg-hover-row"
                >
                  <span className="block font-semibold">{gap.problem}</span>
                  <span className="block truncate text-text-secondary">
                    {gap.page !== null ? `Page ${gap.page}: ` : ""}
                    {gap.text}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2.5 sm:px-4">
        <LionMark speaking={playing} className="h-12 w-12" />
        <div className="min-w-0 flex-1 basis-72">
          <p className="line-clamp-2 min-h-[2.9em] text-lg leading-[1.45] text-text-primary">
            <SpokenLine text={chunk.text} char={char} />
          </p>
          <p className={`mt-0.5 text-xs ${passage?.problem ? "font-bold text-warning" : "text-text-secondary"}`}>
            {passage?.problem ?? passage?.page != null ? `Page ${passage.page}` : "Press Listen to begin"}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button type="button" className={round} onClick={() => goTo(position - 1)} aria-label="Go back a little">
            <Triangle flip />
          </button>
          <button
            type="button"
            onClick={() => {
              if (!playing && index >= chunks.length - 1) seek(0);
              setPlaying(!playing);
            }}
            className="btn btn-primary min-h-12 min-w-32 text-lg"
          >
            {playing ? "Pause" : "Listen"}
          </button>
          <button type="button" className={round} onClick={() => goTo(position + 1)} aria-label="Skip ahead a little">
            <Triangle />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          {gaps.length > 0 && (
            <button
              type="button"
              aria-expanded={showGaps}
              aria-controls="listen-gaps"
              onClick={() => setShowGaps(!showGaps)}
              className="inline-flex min-h-11 items-center gap-1.5 px-2 font-bold text-warning underline decoration-2 underline-offset-4 hover:decoration-4"
            >
              <IconWarningTriangle className="h-4 w-4" />
              {gaps.length} {gaps.length === 1 ? "place" : "places"} to check
            </button>
          )}
          <button
            type="button"
            aria-expanded={showOptions}
            aria-controls="listen-options"
            onClick={() => setShowOptions(!showOptions)}
            className="min-h-11 px-2 font-semibold underline-offset-4 hover:underline"
          >
            Speed and voice
          </button>
          {onClose && (
            <button type="button" onClick={onClose} className="min-h-11 px-2 font-semibold underline-offset-4 hover:underline">
              Close
            </button>
          )}
        </div>
      </div>
      {showOptions && (
        <div id="listen-options" className="view-in flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border px-4 py-3">
          <label className="flex items-center gap-2 font-semibold">
            Speed
            <select value={rate} onChange={(e) => setRate(Number(e.target.value))} className="field">
            {RATES.map((r) => <option key={r} value={r}>{r}×</option>)}
            </select>
          </label>
          {voices.length > 0 && !captionsOnly && (
            <label className="flex min-w-0 items-center gap-2 font-semibold">
              Voice
            <select value={voiceURI} onChange={(e) => setVoiceURI(e.target.value)} className="field min-w-0 max-w-64">
              <option value="">{language ? `Default (${language})` : "Default voice"}</option>
              {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name}</option>)}
            </select>
            </label>
          )}
          <label className="flex min-h-10 cursor-pointer items-center gap-2 font-semibold">
            <input type="checkbox" checked={captionsOnly} onChange={(e) => setCaptionsOnly(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
            No sound, just follow the words
          </label>
          <button type="button" className="link min-h-10" onClick={() => goToHeading(-1)}>Back to the last heading</button>
          <button type="button" className="link min-h-10" onClick={() => goToHeading(1)}>Skip to the next heading</button>
        </div>
      )}
      {(engineFailed || !language) && (
        <p role="status" className="border-t border-border px-4 py-1.5 text-xs text-text-secondary">
          {engineFailed
            ? "This browser has no voice of its own, so follow the highlighted words instead."
            : "Nobody has said what language this document is in, so the voice may sound odd."}
        </p>
      )}
    </section>
  );
}

function Triangle({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={`h-4 w-4 ${flip ? "-scale-x-100" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3l5 5-5 5" />
    </svg>
  );
}
