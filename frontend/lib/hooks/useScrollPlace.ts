import { useEffect, useRef, type RefObject } from "react";
import { prefersCalm } from "@/lib/motion";

/** Calls back with an element's box and the window height as the page scrolls,
 *  at most once a frame. Never calls when calm motion is asked for, so whatever
 *  is drawn must already be complete without it. */
export function useScrollPlace(ref: RefObject<HTMLElement | null>, onPlace: (box: DOMRect, windowHeight: number) => void) {
  const latest = useRef(onPlace);
  useEffect(() => {
    latest.current = onPlace;
  });

  useEffect(() => {
    if (prefersCalm()) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (ref.current) latest.current(ref.current.getBoundingClientRect(), window.innerHeight);
    };
    const ask = () => {
      frame ||= requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", ask);
      window.removeEventListener("resize", ask);
    };
  }, [ref]);
}

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
