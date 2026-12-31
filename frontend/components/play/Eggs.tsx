"use client";

import { useEffect, useRef, useState } from "react";
import { PaperLion } from "@/components/brand/PaperLion";
import { prefersCalm } from "@/lib/motion";
import { MARGIN_NOTES, PLANE, ROAR, flyPlane, roar, type PlaneDetail } from "@/lib/play";

const ROAR_MS = 2600;
const NOTE_MS = 9000;
const SCRAPS = Array.from({ length: 22 }, (_, i) => ({
  // Thrown by eye: a fan, wider at the edges, no two alike.
  x: Math.round((i - 10.5) * 6.4 + ((i * 7) % 5) * 1.7),
  y: -38 - ((i * 13) % 37),
  turn: ((i * 97) % 360) - 180,
  tone: ["#ffc551", "#ffffff", "#df8d10", "#f7ab22"][i % 4],
}));

/** The surprises, performed. Mounted once, on every page. */
export function Eggs() {
  const [roaring, setRoaring] = useState(0);
  const [plane, setPlane] = useState<{ id: number; path: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const nextNote = useRef(0);

  useEffect(() => {
    let typed = "";
    let count = 0;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || target.closest?.("input, textarea, select, [contenteditable]")) return;
      typed = (typed + e.key.toLowerCase()).slice(-4);
      if (typed === "roar") roar();
    };
    const onRoar = () => {
      if (prefersCalm()) setNote("Roar. (Quietly, because you asked for calm.)");
      else setRoaring(++count);
    };
    const onPlane = (e: Event) => {
      const { x, y, note: withNote } = (e as CustomEvent<PlaneDetail>).detail;
      if (withNote) setNote(MARGIN_NOTES[nextNote.current++ % MARGIN_NOTES.length]);
      if (prefersCalm()) return;
      const w = window.innerWidth;
      setPlane({ id: ++count, path: `M${x} ${y}C${x + w * 0.16} ${y + 40} ${x + w * 0.3} ${y - 40} ${x + w * 0.2} ${y - 190}S${x - 40} ${y - 220} ${x + w * 0.1} ${y - 120}S${w * 0.8} ${y - 260} ${w + 160} ${y - 420}` });
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(ROAR, onRoar);
    window.addEventListener(PLANE, onPlane);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(ROAR, onRoar);
      window.removeEventListener(PLANE, onPlane);
    };
  }, []);

  useEffect(() => {
    if (!roaring) return;
    const timer = setTimeout(() => setRoaring(0), ROAR_MS);
    return () => clearTimeout(timer);
  }, [roaring]);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), NOTE_MS);
    return () => clearTimeout(timer);
  }, [note]);

  return (
    <>
      {roaring > 0 && (
        <div key={roaring} aria-hidden="true" className="roar no-print pointer-events-none fixed inset-0 z-[60] overflow-clip">
          <div className="absolute inset-x-0 bottom-0 mx-auto w-[min(46rem,120vw)] max-sm:-left-[10vw]">
            {SCRAPS.map((s, i) => (
              <span
                key={i}
                className="scrap absolute bottom-1/2 left-1/2 h-7 w-4"
                style={{ background: s.tone, "--x": `${s.x}vw`, "--y": `${s.y}vh`, "--turn": `${s.turn * 3}deg`, "--i": i } as React.CSSProperties}
              />
            ))}
            <PaperLion speaking className="roar-lion w-full" />
          </div>
          <p className="roar-word display absolute inset-x-0 top-[12vh] text-center text-[clamp(5rem,21vw,17rem)] leading-none text-mark [-webkit-text-stroke:0.03em_#17262b] [paint-order:stroke_fill]">
            Roar
          </p>
        </div>
      )}

      {plane && (
        <svg
          key={plane.id}
          viewBox="0 0 60 44"
          aria-hidden="true"
          onAnimationEnd={() => setPlane(null)}
          className="plane no-print pointer-events-none fixed left-0 top-0 z-[60] w-16"
          style={{ offsetPath: `path("${plane.path}")` }}
        >
          <path d="M60 22L0 0l11 20z" fill="#fff" stroke="#17262b" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M60 22L11 20 9 34z" fill="#c6d3d5" stroke="#17262b" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M60 22L9 34l-5 10z" fill="#fff" stroke="#17262b" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      )}

      <div role="status" className="no-print pointer-events-none fixed bottom-6 left-4 z-50 max-w-sm sm:left-8">
        {note && (
          <div className="sheet sheet-b card-in pointer-events-auto px-6 py-5 text-lg leading-snug text-white [--sheet:#17262b]">
            {note}
            <button type="button" onClick={() => setNote(null)} className="mt-2 block min-h-10 text-base font-bold underline underline-offset-4 focus-visible:outline-white!">
              Close
            </button>
          </div>
        )}
      </div>
    </>
  );
}

/** The dog-eared corner of the site's last page. */
export function FoldedCorner() {
  return (
    <button
      type="button"
      aria-label="Fold this corner into a paper aeroplane"
      onClick={(e) => flyPlane(e.currentTarget, true)}
      className="folded-corner absolute bottom-0 right-0 h-20 w-20"
    >
      <svg viewBox="0 0 80 80" aria-hidden="true" className="h-full w-full">
        <path d="M80 6L4 80h76z" fill="var(--brand)" />
        <path className="flap" d="M80 6L4 80l12-62z" fill="var(--surface-panel)" stroke="var(--text-primary)" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
