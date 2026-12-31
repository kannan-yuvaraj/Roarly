"use client";

import { useEffect, useRef, useState } from "react";
import { LionPaws } from "@/components/brand/PaperLion";
import { LivelyLion } from "@/components/play/LivelyLion";
import { SpokenLine } from "@/components/SpokenLine";
import { useNarrator } from "@/lib/hooks/useNarrator";
import { prefersCalm } from "@/lib/motion";

// The product in one look: the lion reads the same page twice, first as an
// ordinary PDF gives it, then as Roarly's output does. The page is an excerpt
// of the sample document; the "after" wording is what Listen says for it.
const READINGS = {
  before: [
    "Learner-centred education reforms in India",
    "Graphic.",
    "Low Mid High Memorizing information is the 8 10 2 quickest and most effective way of learning",
  ],
  after: [
    "Heading. Learner-centred education reforms in India",
    "Picture. Bar chart showing how many teachers in Bihar, Maharashtra and Kerala scored low, medium or high.",
    "Table. Memorizing information is the quickest and most effective way of learning. Low: 8, Mid: 10, High: 2.",
  ],
};
type Reading = keyof typeof READINGS;

// Teachers scoring low, medium and high in Bihar, Maharashtra and Kerala.
const BARS = [12, 7, 1, 8, 9, 3, 0, 4, 16];
const BAR_FILL = ["#0f4b59", "#7fa6b0", "#cfdde0"];

/** @param hungry a file is being dragged over the window. */
export function HeroReader({ hungry = false }: { hungry?: boolean }) {
  const [reading, setReading] = useState<Reading>("before");
  const [sound, setSound] = useState(false);
  const rootRef = useRef<HTMLElement>(null);
  const lines = READINGS[reading];
  const { index, char, playing, setPlaying, seek } = useNarrator(lines, { muted: !sound, loop: true });
  const line = lines[index] ?? "";

  // Plays (words only) while it is on screen, unless calm motion is asked for.
  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined" || prefersCalm()) return;
    const observer = new IntersectionObserver(([entry]) => setPlaying(entry.isIntersecting), { threshold: 0.4 });
    observer.observe(root);
    return () => observer.disconnect();
  }, [setPlaying]);

  function choose(next: Reading) {
    setReading(next);
    seek(0);
  }

  const at = (i: number) => (index === i ? "bg-[#ffe9bf] shadow-[0_0_0_7px_#ffe9bf]" : "");

  return (
    <figure ref={rootRef} className="hero-duck relative mx-auto w-full max-w-[29rem] text-[#17262b] lg:mr-0">
      <LivelyLion speaking={playing && !hungry} hungry={hungry} gaze={line ? char / line.length : 0.5} className="z-0 ml-[6%] w-[88%]" />
      <div className="relative z-10 -mt-[13%] rotate-[-1.1deg]">
        <div aria-hidden="true" className="sheet space-y-5 px-7 pb-6 pt-11 [--sheet:#fff] sm:px-9">
          <p className={`display text-[1.6rem] leading-tight ${at(0)}`}>Learner-centred education reforms in India</p>
          <div className={`flex h-20 items-end gap-1 ${at(1)}`}>
            {BARS.map((teachers, i) => (
              <span
                key={i}
                className={`min-h-[2px] flex-1 ${i % 3 === 2 && i < 8 ? "mr-5" : ""}`}
                style={{ height: `${(teachers / 16) * 100}%`, background: BAR_FILL[i % 3] }}
              />
            ))}
          </div>
          <table className={`w-full text-left text-sm ${at(2)}`}>
            <tbody>
              <tr className="border-b-2 border-[#17262b]">
                <td className="py-1" />
                {["Low", "Mid", "High"].map((h) => <td key={h} className="w-11 py-1 font-bold">{h}</td>)}
              </tr>
              <tr>
                <td className="py-1.5 pr-3">Memorizing information is the quickest and most effective way of learning</td>
                {[8, 10, 2].map((n) => <td key={n} className="py-1.5 align-top tabular-nums">{n}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
        <LionPaws className="absolute -top-[2.1rem] left-[6%] w-[88%]" />
      </div>

      <figcaption className="sheet sheet-b relative z-20 -mt-3 px-6 pb-5 pt-5 text-white [--sheet:#17262b] sm:-ml-10 sm:mr-6">
        <p className="sr-only">
          The same page, read aloud. As an ordinary PDF: {READINGS.before.join(" ")} After Roarly: {READINGS.after.join(" ")}
        </p>
        <p aria-hidden="true" className="min-h-[5.2rem] text-lg leading-relaxed">
          {hungry ? "Is that for me? Drop it anywhere." : <SpokenLine text={line} char={char} />}
        </p>
        <div role="group" aria-label="Which version to hear" className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
          {(["before", "after"] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={reading === id}
              onClick={() => choose(id)}
              className="min-h-10 font-bold decoration-[3px] underline-offset-[0.35em] outline-offset-4 hover:underline focus-visible:outline-white! aria-pressed:underline"
            >
              {id === "before" ? "Before" : "After Roarly"}
            </button>
          ))}
          <span className="ml-auto flex gap-5">
            <button type="button" onClick={() => setPlaying(!playing)} className="min-h-10 hover:underline focus-visible:outline-white!">
              {playing ? "Pause" : "Play"}
            </button>
            <button
              type="button"
              aria-pressed={sound}
              onClick={() => {
                setSound(!sound);
                if (!sound) {
                  seek(0);
                  setPlaying(true);
                }
              }}
              className="min-h-10 hover:underline focus-visible:outline-white!"
            >
              {sound ? "Sound off" : "Sound on"}
            </button>
          </span>
        </div>
      </figcaption>
    </figure>
  );
}
