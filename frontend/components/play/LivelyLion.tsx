"use client";

import { useEffect, useRef, useState } from "react";
import { PaperLion } from "@/components/brand/PaperLion";
import { prefersCalm } from "@/lib/motion";
import { roar } from "@/lib/play";

const NAP_MS = 45_000;
const REMARK_MS = 2400;
const REMARKS = ["That’s my nose.", "Still my nose.", "I am trying to read.", "Right. You asked."];

/** The paper lion, awake: it watches the pointer, its mane catches the wind as
 *  the page scrolls, it nods off when nobody is about, and it has opinions
 *  about its nose. All of it is decoration, so none of it is announced. */
export function LivelyLion({ speaking = false, gaze, hungry = false, className = "" }: {
  speaking?: boolean;
  gaze?: number;
  /** Someone is carrying a file towards it. */
  hungry?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [asleep, setAsleep] = useState(false);
  const [presses, setPresses] = useState(0);
  const remark = presses > 0 ? REMARKS[(presses - 1) % REMARKS.length] : null;

  useEffect(() => {
    if (prefersCalm()) return;
    const lion = ref.current!;
    let nap: ReturnType<typeof setTimeout>;
    let calmDown: ReturnType<typeof setTimeout>;
    let lastY = window.scrollY;

    const wake = () => {
      setAsleep(false);
      clearTimeout(nap);
      nap = setTimeout(() => setAsleep(true), NAP_MS);
    };
    const watch = (e: PointerEvent) => {
      wake();
      const box = lion.getBoundingClientRect();
      const dx = e.clientX - (box.left + box.width / 2);
      const dy = e.clientY - (box.top + box.height * 0.57);
      const reach = Math.min(1, Math.hypot(dx, dy) / 220) / (Math.hypot(dx, dy) || 1);
      lion.style.setProperty("--look-x", `${(dx * reach * 11).toFixed(1)}px`);
      lion.style.setProperty("--look-y", `${(dy * reach * 9).toFixed(1)}px`);
    };
    const wind = () => {
      wake();
      const gust = Math.max(-9, Math.min(9, (window.scrollY - lastY) * 0.22));
      lastY = window.scrollY;
      lion.style.setProperty("--wind", `${gust.toFixed(1)}deg`);
      clearTimeout(calmDown);
      calmDown = setTimeout(() => lion.style.setProperty("--wind", "0deg"), 90);
    };

    wake();
    window.addEventListener("pointermove", watch, { passive: true });
    window.addEventListener("scroll", wind, { passive: true });
    window.addEventListener("keydown", wake);
    return () => {
      clearTimeout(nap);
      clearTimeout(calmDown);
      window.removeEventListener("pointermove", watch);
      window.removeEventListener("scroll", wind);
      window.removeEventListener("keydown", wake);
    };
  }, []);

  useEffect(() => {
    if (presses === 0) return;
    if (presses % REMARKS.length === 0) roar();
    const timer = setTimeout(() => setPresses((n) => (n % REMARKS.length === 0 ? 0 : n)), REMARK_MS);
    return () => clearTimeout(timer);
  }, [presses]);

  return (
    <div ref={ref} aria-hidden="true" onClick={() => setPresses((n) => n + 1)} className={`relative ${speaking ? "is-reading" : ""} ${className}`}>
      <PaperLion speaking={speaking || hungry} gaze={speaking ? gaze : 0.5} className={`w-full ${asleep && !speaking ? "is-asleep" : ""} ${presses % 2 ? "is-pressed" : ""}`} />
      {asleep && !speaking && <span className="display rise absolute right-[8%] top-[6%] text-3xl text-brand-ink">zzz</span>}
      {remark && (
        <span key={presses} className="sheet sheet-b pop absolute -left-2 top-[4%] z-30 px-4 py-2 text-base font-bold text-white [--sheet:#17262b]">
          {remark}
        </span>
      )}
    </div>
  );
}
