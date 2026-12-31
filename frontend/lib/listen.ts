// What a listener hears. Turns the accessible Markdown (the same reading order
// as the Word file) into passages worded the way a screen reader announces
// them, and marks the places where a listener would be left guessing.

export type PassageKind = "page" | "heading" | "text" | "list" | "table" | "image" | "note";

export interface Passage {
  kind: PassageKind;
  text: string;
  /** 1-based line in the Markdown. */
  line: number;
  /** Physical PDF page, when known. */
  page: number | null;
  level?: number;
  /** Set when a listener would miss something here. */
  problem?: string;
}

export interface PassageContext {
  /** Ids of images a reviewer marked decorative: screen readers skip them. */
  decorativeImages: ReadonlySet<string>;
  /** Physical page for a printed page number; null when it is not known. */
  pageForLabel: (label: string) => number | null;
}

const noteNumber = (id: string) => id.match(/(\d+)$/)?.[1] ?? id;

/** Markdown inline syntax as it would be spoken. */
export function speakInline(markdown: string): string {
  return markdown
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/?[a-z][^>]*>/gi, "")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[\^([^\]]+)\]/g, (_, id: string) => ` (note ${noteNumber(id)}) `)
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1, link,")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/(^|[^\w\\])[*_]([^*_]+)[*_](?!\w)/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\\([\\`*_{}[\]()#+\-.!|$])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

function tableCells(row: string): string[] {
  return row
    .trim()
    .replace(/^\||\|$/g, "")
    .split(/(?<!\\)\|/)
    .map(speakInline);
}

function speakTable(rows: string[]): Pick<Passage, "text" | "problem"> {
  const [headers, ...body] = rows.filter((row) => !/^\s*\|?[\s:|-]+\|?\s*$/.test(row)).map(tableCells);
  const spokenRows = body.map((cells) =>
    cells
      .map((cell, i) => (cell ? (headers[i] ? `${headers[i]}: ${cell}` : cell) : ""))
      .filter(Boolean)
      .join(", ")
  );
  const unnamed = headers.filter((h) => !h).length;
  return {
    text: [`Table, ${count(headers.length, "column")}, ${count(body.length, "row")}`, ...spokenRows].filter(Boolean).join(". ") + ".",
    problem: unnamed ? `${unnamed} of ${headers.length} columns have no header, so their cells are read without context.` : undefined,
  };
}

export function toPassages(markdown: string, context: PassageContext): Passage[] {
  const lines = markdown.split("\n");
  const passages: Passage[] = [];
  let page: number | null = null;
  let lastLevel = 0;
  let paragraph: { text: string[]; line: number } | null = null;

  const add = (passage: Omit<Passage, "page">) => {
    if (passage.text) passages.push({ ...passage, page });
  };
  const flush = () => {
    if (paragraph) add({ kind: "text", text: speakInline(paragraph.text.join(" ")), line: paragraph.line });
    paragraph = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    const line = i + 1;

    if (!raw || /^<!--.*-->$/.test(raw) || /^(-{3,}|\*{3,})$/.test(raw)) {
      flush();
      continue;
    }

    const heading = raw.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flush();
      const level = heading[1].length;
      const text = speakInline(heading[2]);
      if (level === 6) {
        // Heading 6 is reserved for the printed page number that opens a page.
        page = context.pageForLabel(text) ?? page;
        add({ kind: "page", text: `Page ${text}.`, line });
        continue;
      }
      add({
        kind: "heading",
        level,
        text: `Heading level ${level}. ${text}`,
        line,
        problem: lastLevel && level > lastLevel + 1 ? `Heading level jumps from ${lastLevel} to ${level}.` : undefined,
      });
      lastLevel = level;
      continue;
    }

    const image = raw.match(/^!\[([^\]]*)\]\(([^)]*)\)$/);
    if (image) {
      flush();
      // The path may hold the job's id before the image's; the image's is last.
      const id = image[2].match(/[0-9a-f]{32}/g)?.at(-1);
      if (id && context.decorativeImages.has(id)) continue;
      const alt = speakInline(image[1]);
      add({
        kind: "image",
        text: alt ? `Image. ${alt}` : "Image, no description.",
        line,
        problem: alt ? undefined : "This image has no description.",
      });
      continue;
    }

    if (raw.startsWith("|")) {
      flush();
      const rows = [raw];
      while (lines[i + 1]?.trim().startsWith("|")) rows.push(lines[++i]);
      add({ kind: "table", line, ...speakTable(rows) });
      continue;
    }

    const note = raw.match(/^\[\^([^\]]+)\]:\s*(.*)$/);
    if (note) {
      flush();
      add({ kind: "note", text: `Note ${noteNumber(note[1])}. ${speakInline(note[2])}`, line });
      continue;
    }

    const item = raw.match(/^(?:[-*+]|(\d+)[.)])\s+(.*)$/);
    if (item) {
      flush();
      add({ kind: "list", text: `${item[1] ? `${item[1]}.` : "Bullet."} ${speakInline(item[2])}`, line });
      continue;
    }

    paragraph ??= { text: [], line };
    paragraph.text.push(raw.replace(/^>\s?/, ""));
  }
  flush();
  return passages;
}

/** Browsers cut long utterances off, so speak a passage a sentence or so at a time. */
export function splitForSpeech(text: string, max = 220): string[] {
  const out: string[] = [];
  let current = "";
  for (const word of text.split(" ")) {
    const full = `${current} ${word}`.trim();
    if (current && (full.length > max || (/[.!?:;]$/.test(current) && current.length > max * 0.5))) {
      out.push(current);
      current = word;
    } else {
      current = full;
    }
  }
  if (current) out.push(current);
  return out;
}
