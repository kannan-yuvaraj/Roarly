// The lion, cut from paper. Its mane is made of strips of document: plain
// marigold sheet, and white pages with the lines of text still on them.
// Angles, lengths and trims are set by eye; no two strips are alike.
export const STRIPS: { angle: number; length: number; width: number; tone: "deep" | "mid" | "light" | "page"; trim: number }[] = [
  { angle: -121, length: 158, width: 50, tone: "deep", trim: 7 },
  { angle: -103, length: 176, width: 47, tone: "page", trim: -8 },
  { angle: -86, length: 171, width: 52, tone: "mid", trim: 10 },
  { angle: -69, length: 190, width: 46, tone: "light", trim: -5 },
  { angle: -53, length: 181, width: 51, tone: "deep", trim: 9 },
  { angle: -36, length: 199, width: 48, tone: "page", trim: 6 },
  { angle: -19, length: 187, width: 53, tone: "mid", trim: -9 },
  { angle: -2, length: 202, width: 47, tone: "light", trim: 8 },
  { angle: 15, length: 189, width: 52, tone: "deep", trim: -6 },
  { angle: 32, length: 197, width: 46, tone: "mid", trim: 9 },
  { angle: 49, length: 180, width: 51, tone: "page", trim: -7 },
  { angle: 66, length: 188, width: 48, tone: "light", trim: 5 },
  { angle: 84, length: 170, width: 53, tone: "mid", trim: -10 },
  { angle: 101, length: 177, width: 46, tone: "deep", trim: 8 },
  { angle: 119, length: 156, width: 51, tone: "light", trim: -4 },
];
export const FILL = { deep: "#df8d10", mid: "#f7ab22", light: "#ffc551", page: "#ffffff" };
const LINES = [0.94, 0.7, 0.86, 0.5];

/** Ears, then the face over them. */
export function LionHead() {
  return (
    <>
      <path d="M126 176l-22-62 72 14zM312 172l24-58-74 11z" fill="#ffd98a" />
      <path d="M130 158l-10-30 34 7zM309 154l11-27-35 5z" fill="#c9780a" />
      <path d="M137 146l81-23 84 21 17 78-42 62-57 22-62-20-39-61z" fill="#ffd98a" />
      <path d="M181 226l39-11 40 10 9 39-48 27-48-25z" fill="#fff" />
    </>
  );
}

/** Reading glasses, held together the way everyone's are. */
export function LionGlasses() {
  return (
    <>
      <g fill="#fff" stroke="#17262b" strokeWidth="6">
        <circle cx="179" cy="190" r="29" />
        <circle cx="260" cy="188" r="29" />
        <path d="M208 187q12-10 23-1" fill="none" />
        <path d="M150 186l-19-7M289 184l20-8" fill="none" />
      </g>
      <path d="M216 178l9 1-1 13-9-1z" fill="#fff" stroke="#17262b" strokeWidth="1.5" />
    </>
  );
}

/** Eyes, brows, nose and mouth. `--look-x/y` add to the reading gaze when the lion is watching someone. */
export function LionFeatures({ look = 0 }: { look?: number }) {
  return (
    <>
      <g className="eyes" style={{ translate: `calc(${look}px + var(--look-x, 0px)) calc(7px + var(--look-y, 0px))` }} fill="#17262b">
        <circle cx="179" cy="190" r="8" />
        <circle cx="260" cy="188" r="8" />
      </g>
      <path className="brows" d="M155 150q22-14 45-3M239 146q24-11 45 2" fill="none" stroke="#17262b" strokeWidth="7" />
      <path d="M200 222l41-1-20 20z" fill="#17262b" />
      <g className="mouth">
        <path d="M194 250q26 13 54-1-3 40-28 41-23-2-26-40z" fill="#17262b" />
        <path d="M207 277q14-12 28 0-13 14-28 0z" fill="#d2553a" />
      </g>
      <path d="M172 243l-46-7M173 254l-45 6M268 242l46-9M268 253l45 4" stroke="#17262b" strokeWidth="2.5" />
    </>
  );
}

/** @param gaze 0 to 1: how far along the line the lion is reading. */
export function PaperLion({ speaking = false, gaze = 0.5, className = "" }: { speaking?: boolean; gaze?: number; className?: string }) {
  const look = (gaze - 0.5) * 9;
  return (
    <svg viewBox="0 0 440 330" aria-hidden="true" className={`paper-lion ${speaking ? "is-speaking" : ""} ${className}`}>
      {STRIPS.map((s, i) => (
        <g key={s.angle} transform={`translate(220 222) rotate(${s.angle})`}>
          <g className="strip" style={{ "--i": i } as React.CSSProperties}>
            <path d={`M${-s.width / 2 + 7} -40L${-s.width / 2} ${-s.length + s.trim}L${s.width / 2} ${-s.length - s.trim}L${s.width / 2 - 7} -40z`} fill={FILL[s.tone]} />
            {s.tone === "page" &&
              LINES.map((share, line) => (
                <path key={line} d={`M${-14 + line * 9.5} -92v${-(s.length - 112) * share}`} stroke="#17262b" strokeWidth="2.6" opacity=".75" />
              ))}
          </g>
        </g>
      ))}
      <LionHead />
      <LionGlasses />
      <LionFeatures look={look} />
    </svg>
  );
}

/** Drawn separately, so the paws can hold the top edge of whatever is in front. */
export function LionPaws({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 440 74" aria-hidden="true" className={className}>
      {[
        "M58 8l66-5 15 28-8 33-61 5-19-28z",
        "M306 3l67 7 9 31-20 26-60-6-9-33z",
      ].map((d) => <path key={d} d={d} fill="#ffd98a" />)}
      <path d="M78 66l-4-22M98 67l-1-24M117 64l3-21M320 61l-3-21M340 64l1-24M360 64l5-20" stroke="#17262b" strokeWidth="3.5" />
    </svg>
  );
}
