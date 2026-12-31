"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { prefersCalm } from "@/lib/motion";
import { LionMark } from "@/components/brand/Logo";

const ACTIVE = '[aria-selected="true"],[aria-pressed="true"],[aria-current="page"]';

/** The pill that glides between the options of a tab bar, filter group or nav.
 *  Drop it in as a child of the (positioned) container: it finds the active
 *  sibling by its ARIA state, so callers add nothing but `active`. */
export function Glide({ active, className = "rounded-md bg-accent" }: { active: string | null; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);

  useLayoutEffect(() => {
    const pill = ref.current;
    const host = pill?.parentElement;
    if (!pill || !host) return;
    const place = () => {
      const target = host.querySelector<HTMLElement>(ACTIVE);
      pill.style.opacity = target ? "1" : "0";
      if (!target) return;
      // The first placement must not slide in from the corner.
      pill.style.transitionDuration = placed.current ? "" : "0s";
      pill.style.width = `${target.offsetWidth}px`;
      pill.style.height = `${target.offsetHeight}px`;
      pill.style.translate = `${target.offsetLeft}px ${target.offsetTop}px`;
      placed.current = true;
    };
    place();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(place);
    observer.observe(host);
    return () => observer.disconnect();
  }, [active]);

  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={`pointer-events-none absolute left-0 top-0 z-0 opacity-0 transition-[translate,width,height,opacity] duration-300 ease-[var(--ease-out)] ${className}`}
    />
  );
}

/** A number that counts to its value, and re-counts when it changes. The real
 *  value is what assistive technology reads, never the frames in between. */
export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const start = from.current;
    from.current = value;
    let frame = 0;
    const began = performance.now();
    const duration = prefersCalm() ? 0 : 800;
    const tick = (now: number) => {
      const t = duration === 0 ? 1 : Math.min(1, (now - began) / duration);
      setShown(Math.round(start + (value - start) * (1 - Math.pow(1 - t, 4))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return (
    <>
      <span aria-hidden="true">{shown.toLocaleString("en")}{suffix}</span>
      <span className="sr-only">{value.toLocaleString("en")}{suffix}</span>
    </>
  );
}

/** One roar: lines thrown out from a point. Plays once, when it mounts. */
export function Burst() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2">
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} className="absolute block" style={{ rotate: `${(360 / 14) * i}deg` }}>
          <span
            className={`block h-[3px] w-10 origin-left rounded-sm bg-accent`}
            style={{ translate: "34px 0", animation: "burst 760ms var(--ease-out) forwards", animationDelay: `${(i % 3) * 40}ms`, scale: "0 1" }}
          />
        </span>
      ))}
    </span>
  );
}

export function Loading({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 p-8 text-sm text-text-secondary">
      <LionMark speaking className="h-10 w-10" />
      <p>{children}</p>
    </div>
  );
}
