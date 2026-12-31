import { flushSync } from "react-dom";

/** True when the visitor's system or the Comfort settings ask for less motion. */
export function prefersCalm(): boolean {
  return (
    document.documentElement.dataset.motion === "calm" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Apply a state change inside a View Transition when the browser has them,
 *  so named elements glide to their new place. Otherwise just apply it. */
export function transition(update: () => void): ViewTransition | null {
  if (!document.startViewTransition || prefersCalm()) {
    update();
    return null;
  }
  const view = document.startViewTransition(() => flushSync(update));
  // A second change mid-flight skips the first; that rejection is expected.
  view.ready.catch(() => undefined);
  view.finished.catch(() => undefined);
  return view;
}
