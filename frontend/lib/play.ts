// The site's small surprises. Anything can ask for one; components/play/Eggs.tsx
// performs it. None of them carries information or is needed for a task.
export const ROAR = "roarly:roar";
export const PLANE = "roarly:plane";

export interface PlaneDetail {
  x: number;
  y: number;
  /** Deliver one of the margin notes when it lands. */
  note: boolean;
}

export const roar = () => window.dispatchEvent(new Event(ROAR));

export function flyPlane(from?: Element | null, note = false) {
  const box = from?.getBoundingClientRect();
  const detail: PlaneDetail = {
    x: box ? box.left + box.width / 2 : window.innerWidth * 0.2,
    y: box ? box.top + box.height / 2 : window.innerHeight * 0.8,
    note,
  };
  window.dispatchEvent(new CustomEvent(PLANE, { detail }));
}

export const MARGIN_NOTES = [
  "Every strand of the lion’s mane is a line from somebody’s document.",
  "Roarly used to be called RAWRS: Remediation & Accessibility Work Reduction System. You can see why we changed it.",
  "The letters you are reading were drawn by the Braille Institute, so that I, l and 1 never pass for each other.",
  "The glasses are held together with tape. It reads a lot.",
  "Try typing the word “roar”. Go on, nobody is looking.",
  "The lion says it hates having its nose pressed. We don’t believe it.",
];
