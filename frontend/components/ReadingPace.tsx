"use client";

import { useRef, type CSSProperties } from "react";
import { clamp01, useScrollPlace } from "@/lib/hooks/useScrollPlace";

const WORDS =
  "Your eyes can skip. They have already seen how long this is and where it ends. A listener gets one word, then the next. So every word has to be in the right place.".split(" ");

/** The reader's scroll becomes the voice: one word at a time, at their pace. */
export function ReadingPace() {
  const ref = useRef<HTMLParagraphElement>(null);

  useScrollPlace(ref, (box, windowHeight) => {
    const read = clamp01((windowHeight * 0.82 - box.top) / (windowHeight * 0.42 + box.height * 0.5));
    ref.current?.style.setProperty("--read", (read * (WORDS.length + 1)).toFixed(2));
  });

  return (
    <section aria-label="Why it matters" className="relative mt-20 bg-[var(--band)] text-white lg:mt-28">
      <svg className="cut-edge -mt-px" viewBox="0 0 1200 50" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0v24l214 13 158-19 246 22 171-15 203 17 208-21V0z" />
      </svg>
      <p ref={ref} className="reading-pace display mx-auto max-w-5xl px-5 py-16 text-[clamp(2rem,5.2vw,4rem)] leading-[1.18] sm:px-8 lg:py-24">
        {WORDS.map((word, i) => (
          <span key={i}><span style={{ "--i": i } as CSSProperties}>{word}</span> </span>
        ))}
      </p>
      <svg className="cut-edge -mb-0.5" viewBox="0 0 1200 50" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 50V22l141 15 262-24 197 19 224-14 180 21 196-16v27z" />
      </svg>
    </section>
  );
}
