"use client";

import { useState } from "react";
import { SpokenLine } from "@/components/SpokenLine";
import { useNarrator } from "@/lib/hooks/useNarrator";

// What an ordinary PDF really does to each of these when it is read aloud.
const ROUNDS = [
  { heard: "Low Mid High Memorizing information is the 8 10 2 quickest and most effective", answer: "Tables", options: ["Tables", "Footnotes", "Headings"], reply: "A table. The numbers have lost their column names." },
  { heard: "Graphic.", answer: "Pictures", options: ["Headings", "Page numbers", "Pictures"], reply: "A picture. That one word is all a listener gets." },
  { heard: "Most teachers agreed 14 that the lesson should start with a question", answer: "Footnotes", options: ["Tables", "Footnotes", "Columns"], reply: "A footnote. Fourteen what? The note is on another page." },
  { heard: "The reform began in than their own teachers small schools had been taught", answer: "Columns", options: ["Columns", "Pictures", "Headings"], reply: "Two columns, read straight across." },
  { heard: "in rural schools. Findings Teachers told us that", answer: "Headings", options: ["Page numbers", "Headings", "Tables"], reply: "A heading. “Findings” went by like any other word." },
  { heard: "a shift in 343 Policy Futures in Education classroom practice", answer: "Page numbers", options: ["Columns", "Footnotes", "Page numbers"], reply: "A page number, dropped into the middle of a sentence." },
];

const VERDICT = (right: number) =>
  right === ROUNDS.length ? "All six at the first go. You have very good ears."
  : right >= 3 ? "Not bad. Imagine doing that for a whole report."
  : "Hard, isn’t it? It’s not you. It’s the PDF.";

/** Guess what you are hearing. A right answer opens the matching explanation. */
export function GuessGame({ onReveal }: { onReveal: (part: string) => void }) {
  const [round, setRound] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const [solved, setSolved] = useState(false);
  const [firstTime, setFirstTime] = useState(0);
  const current = ROUNDS[round];
  const { char, playing, setPlaying, seek } = useNarrator(current ? [current.heard] : [], { muted: false });

  function guess(option: string) {
    if (option !== current.answer) return setWrong([...wrong, option]);
    setPlaying(false);
    setSolved(true);
    if (wrong.length === 0) setFirstTime(firstTime + 1);
    onReveal(option);
  }

  function go(next: number) {
    setRound(next);
    setWrong([]);
    setSolved(false);
    if (next === 0) setFirstTime(0);
  }

  return (
    <div className={`sheet px-6 pb-7 pt-6 [--sheet:var(--brand)] sm:px-8 ${playing ? "is-reading" : ""}`}>
      <div className="text-brand-ink">
        <h3 className="display text-2xl">What am I reading?</h3>
        {current ? (
          <>
            <p className="mt-1">This is how a listener hears it. Guess what it was on the page.</p>
            <blockquote className="display mt-5 min-h-[6.5rem] text-2xl leading-snug">
              “{playing ? <SpokenLine text={current.heard} char={char} /> : current.heard}”
            </blockquote>
            <button
              type="button"
              onClick={() => {
                seek(0);
                setPlaying(!playing);
              }}
              className="mt-1 min-h-10 font-bold underline decoration-2 underline-offset-4 hover:decoration-4"
            >
              {playing ? "Stop" : "Read it to me"}
            </button>
            <div role="group" aria-label="Your guess" className="mt-4 flex flex-wrap gap-2.5">
              {current.options.map((option) => (
                <button
                  key={option}
                  type="button"
                  disabled={solved || wrong.includes(option)}
                  onClick={() => guess(option)}
                  className={`btn border-brand-ink! text-brand-ink ${solved && option === current.answer ? "bg-brand-ink! text-brand!" : wrong.includes(option) ? "bg-transparent! line-through" : "bg-transparent hover:bg-brand-ink hover:text-brand"}`}
                >
                  {option}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p className="display mt-5 text-2xl leading-snug">{VERDICT(firstTime)}</p>
        )}
        <p role="status" className="mt-5 min-h-7 text-lg">
          {solved ? current.reply : wrong.length > 0 ? `Not ${wrong.at(-1)!.toLowerCase()}. Have another listen.` : ""}
        </p>
        {(solved || !current) && (
          <button type="button" autoFocus onClick={() => go(current ? round + 1 : 0)} className="btn btn-primary mt-3">
            {!current ? "Play again" : round === ROUNDS.length - 1 ? "How did I do?" : "Next one"}
          </button>
        )}
      </div>
    </div>
  );
}
