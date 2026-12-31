"use client";

import { IN_BROWSER } from "@/lib/engine";
import { useRef, useState, type CSSProperties } from "react";
import { FILL, LionFeatures, LionGlasses, LionHead, STRIPS } from "@/components/brand/PaperLion";
import { SpokenLine } from "@/components/SpokenLine";
import { clamp01, useScrollPlace } from "@/lib/hooks/useScrollPlace";

// The brand, acted out by the reader's own scrolling: a flat page is cut into
// its lines of text, and the lines become the mane of a lion that reads aloud.
// The steps are an ordinary list beside it, so nothing depends on the picture.
const STEPS = [
  { title: "Give it your PDF.", text: `Anything from a letter to a textbook${IN_BROWSER ? "" : ", even one that was scanned"}. To a listener it is still one flat sheet.` },
  { title: "Answer a few questions.", text: "Roarly takes the page apart, line by line, and asks about the bits it isn’t sure of. “What does this picture show?” is about as hard as it gets." },
  { title: "Take home a Word file.", text: "Now it has a voice. Listen to it first if you like, then download it and send it to anyone." },
];

const PAGE = { top: 8, row: 21.6, width: 240 };
// The top line of the page becomes the top of the mane, then left and right in turn.
const ROW = new Map([...STRIPS].sort((a, b) => Math.abs(a.angle) - Math.abs(b.angle)).map((s, row) => [s.angle, row]));
const WORDS = ["34 7 19 7 46 7", "18 7 52 7 27 7", "41 7 25 7 13 7", "26 7 37 7 21 7"];
const SPOKEN = "Heading level 2. Findings.";

export function PaperStory() {
  const listRef = useRef<HTMLOListElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [voice, setVoice] = useState<number | null>(null);

  useScrollPlace(listRef, (box, windowHeight) => {
    // The line the eye is on: mid-window, or below the picture on a phone.
    const eye = windowHeight * (window.innerWidth < 1024 ? 0.74 : 0.5);
    // 0 when the first step is on that line, 1 when the last one is.
    const p = clamp01(((eye - box.top) / box.height - 1 / 6) * 1.5);
    stageRef.current?.style.setProperty("--p", p.toFixed(4));
    // It speaks as fast as you scroll.
    setVoice(p > 0.84 ? Math.round(((p - 0.84) / 0.16) * (SPOKEN.length - 9)) : null);
  });

  return (
    <section aria-labelledby="steps-heading" className="mx-auto max-w-6xl px-5 pt-14 sm:px-8 lg:pt-20">
      <h2 id="steps-heading" className="display text-4xl sm:text-5xl">What happens to it</h2>
      <div className="grid gap-x-14 lg:grid-cols-[1fr_1.15fr]">
        <div className="story-stage z-10 max-lg:order-first max-lg:-mx-5 max-lg:bg-surface-canvas max-lg:px-5 max-lg:pb-3 max-lg:pt-3 lg:order-last">
          <div ref={stageRef} aria-hidden="true" className={`story sheet h-full [--sheet:var(--brand)] ${voice !== null ? "is-reading" : ""}`}>
            <svg viewBox="0 0 440 340" className={`paper-lion h-[84%] w-full p-3 sm:p-6 lg:h-full ${voice !== null ? "is-speaking" : ""}`}>
              {/* The whole page, before the scissors. */}
              <g className="story-page">
                <rect x={220 - PAGE.width / 2} y={PAGE.top} width={PAGE.width} height={PAGE.row * STRIPS.length} fill="#fff" />
                {STRIPS.map((_, row) => (
                  <path
                    key={row}
                    d={`M${220 - PAGE.width / 2 + 24} ${PAGE.top + PAGE.row * (row + 0.5)}h${row === 0 ? 110 : row % 5 === 4 ? 122 : 188}`}
                    stroke="#17262b"
                    strokeWidth={row === 0 ? 9 : 3.5}
                    strokeDasharray={row === 0 ? undefined : WORDS[row % WORDS.length]}
                    vectorEffect="non-scaling-stroke"
                    opacity=".72"
                  />
                ))}
              </g>
              {STRIPS.map((s, i) => {
                const row = ROW.get(s.angle)!;
                const length = s.length - 40;
                const reach = 40 + length / 2;
                const turn = (s.angle * Math.PI) / 180;
                return (
                  <g
                    key={s.angle}
                    className="strand"
                    style={{
                      "--row": row,
                      "--x0": 220, "--y0": PAGE.top + PAGE.row * (row + 0.5), "--r0": s.angle < 0 ? -90 : 90, "--w0": (PAGE.row / s.width).toFixed(3), "--h0": (PAGE.width / length).toFixed(3),
                      // Rounded, so the server and the browser print the same number.
                      "--x1": Math.round(220 + Math.sin(turn) * reach), "--y1": Math.round(222 - Math.cos(turn) * reach), "--r1": s.angle,
                    } as CSSProperties}
                  >
                    <path
                      d={`M${-s.width / 2 + 7} ${length / 2}L${-s.width / 2} ${-length / 2 + s.trim}L${s.width / 2} ${-length / 2 - s.trim}L${s.width / 2 - 7} ${length / 2}z`}
                      style={{ fill: `color-mix(in srgb, ${FILL[s.tone]} calc(var(--e) * 100%), #fff)` }}
                    />
                    <path
                      d={`M0 ${s.angle < 0 ? -length / 2 + 16 : length / 2 - 16}V${(s.angle < 0 ? 1 : -1) * length * (row === 0 ? 0.05 : row % 5 === 4 ? 0.12 : 0.38)}`}
                      stroke="#17262b"
                      strokeWidth={row === 0 ? 9 : 3.5}
                      strokeDasharray={row === 0 ? undefined : WORDS[i % WORDS.length]}
                      vectorEffect="non-scaling-stroke"
                      opacity=".72"
                    />
                  </g>
                );
              })}
              <g className="story-head"><LionHead /></g>
              <g className="story-features"><g className="story-glasses"><LionGlasses /></g><LionFeatures look={voice === null ? -3 : (voice / SPOKEN.length - 0.4) * 9} /></g>
            </svg>
            <p className="story-slip sheet sheet-b rotate-[-2deg] text-[#17262b] [--k:-1] [--sheet:#fff]">annual-report.pdf</p>
            <p className="story-slip sheet rotate-[1.5deg] text-[#17262b] [--k:0] [--sheet:#fff]">What does this picture show?</p>
            <p className="story-slip sheet sheet-b text-white [--k:1] [--sheet:#17262b]">
              {voice === null ? SPOKEN : <SpokenLine text={SPOKEN} char={SPOKEN.lastIndexOf(" ", voice) + 1} />}
            </p>
          </div>
        </div>
        <ol ref={listRef} className="story-steps">
          {STEPS.map((step, i) => (
            <li key={step.title} className="flex flex-col justify-center">
              <span aria-hidden="true" className="display text-7xl leading-none text-accent sm:text-8xl">{i + 1}</span>
              <h3 className="display mt-4 text-3xl leading-tight sm:text-4xl">{step.title}</h3>
              <p className="mt-3 max-w-[40ch] text-xl leading-relaxed text-text-secondary">{step.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
