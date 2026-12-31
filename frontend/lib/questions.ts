// Everything Roarly needs a person for, as one list of plain questions.
import type { CorrectionItem, ImageItem, MetadataItem, TableItem } from "@/lib/api";
import { isPending } from "@/lib/correctionFilters";

export type Question =
  | { kind: "language"; id: "language"; suggested: string }
  | { kind: "title"; id: "title"; suggested: string }
  | { kind: "picture"; id: string; image: ImageItem }
  | { kind: "table"; id: string; table: TableItem; suggested: string }
  | { kind: "fix"; id: string; correction: CorrectionItem };

export function needsDescription(image: ImageItem): boolean {
  if (image.extraction_failed) return false;
  const status = image.figure?.alt_text_status ?? null;
  return status === null || status === "pending_review" || status === "ai_generated" || status === "rejected";
}

const rowText = (row: TableItem["rows"][number]) => row.cells.map((c) => c.text.trim()).filter(Boolean).join(" ");

/** Some papers print "Table 3. Teachers’ beliefs…" as the table's own first row. */
function titleInside(table: TableItem): string {
  const first = table.rows[0] ? rowText(table.rows[0]) : "";
  return /^table\s*\d/i.test(first) ? first : "";
}

/** What a listener wants to know before a table starts: its size and its columns. */
export function describeTable(table: TableItem): string {
  const header = titleInside(table) ? undefined : table.rows.find((r) => r.is_header_row);
  const names = header?.cells.map((c) => c.text.trim()).filter(Boolean) ?? [];
  const rows = table.rows.filter((r) => !r.is_header_row).length;
  const size = `${rows} ${rows === 1 ? "row" : "rows"} and ${table.col_count} ${table.col_count === 1 ? "column" : "columns"}`;
  return names.length > 0 ? `${size}. The columns are: ${names.join("; ").replace(/\.$/, "")}.` : `${size}.`;
}

/** "en" becomes the English spoken where the reader is, when it is on the list. */
export function likelyLanguage(suggested: string | null | undefined, reader = typeof navigator === "undefined" ? "" : navigator.language): string {
  if (!suggested) return "";
  if (reader.startsWith(`${suggested}-`) && LANGUAGES.includes(reader)) return reader;
  return LANGUAGES.find((code) => code.split("-")[0] === suggested) ?? "";
}

/** The description someone wrote. The stand-in every new picture starts with
 *  ("Image from page 1: description pending human review") is not one. */
export function writtenDescription(image: ImageItem): string {
  const text = image.figure?.alt_text ?? "";
  return text.includes("pending human review") ? "" : text;
}

export function buildQuestions(
  metadata: MetadataItem | null, images: ImageItem[], corrections: CorrectionItem[], tables: TableItem[] = [],
): Question[] {
  return [
    ...(metadata && !metadata.language ? [{ kind: "language", id: "language", suggested: likelyLanguage(metadata.suggested_language) } as const] : []),
    ...(metadata && !metadata.title ? [{ kind: "title", id: "title", suggested: metadata.suggested_title ?? "" } as const] : []),
    ...images.filter(needsDescription).map((image) => ({ kind: "picture", id: image.image_id, image }) as const),
    ...tables.filter((t) => !t.caption || !t.summary).map((table) => ({ kind: "table", id: table.table_id, table, suggested: table.caption || table.suggested_caption || titleInside(table) }) as const),
    ...corrections.filter(isPending).map((correction) => ({ kind: "fix", id: correction.correction_id, correction }) as const),
  ];
}

// A suggestion reads as one question whose "yes" is the suggested change.
const ASK: Record<string, string> = {
  HEADING_MISSING_FROM_PACKAGE: "Should this be a heading?",
  HEADING_LEVEL_MISMATCH: "Should this heading be a different size?",
  HEADING_TEXT_OCR_ERROR: "Is this what the heading says?",
  HEADING_UNCONFIRMED_BY_PDF: "Roarly couldn’t find this heading on the page. Use its suggestion?",
  HEADING_LIKELY_RUNNING_HEADER: "This repeats at the top of the pages. Use Roarly’s suggestion for it?",
  LIST_MISSING_FROM_PACKAGE: "Should this be a list?",
  LIST_ITEM_COUNT_MISMATCH: "Does this list match the page?",
  FOOTNOTE_MISSING_FROM_PACKAGE: "Is this footnote missing from the text?",
  FOOTNOTE_ANCHOR_WRONG_PAGE: "Does this footnote belong on another page?",
  FOOTNOTE_BODY_UNLINKED: "This looks like a footnote with no number pointing to it. Use Roarly’s suggestion?",
  GARBLED_OCR_REREAD: "Which of these matches the page?",
  TABLE_MISSING_FROM_PACKAGE: "Should this table be added?",
  CALLOUT_WEAK_LABEL_MATCH: "Is this a boxed note?",
};
const ASK_TYPE: Record<string, string> = {
  heading: "Does this heading look right to you?",
  table: "Does this table match the page?",
  list: "Does this list match the page?",
  footnote: "Does this footnote match the page?",
  figure: "Is this the right picture?",
  image: "Is this the right picture?",
  ocr_text: "Which of these matches the page?",
  paragraph: "Which of these matches the page?",
};

export const askFix = (c: CorrectionItem): string =>
  ASK[c.reason_code] ?? ASK_TYPE[c.object_type] ?? "Roarly would change this. Is that right?";

/** Why Roarly is asking, when it has nothing to suggest. The exact finding stays under "More options". */
export function explainFix(c: CorrectionItem): string {
  const words = c.problem.match(/'(.+?)'(?= sits|\))/)?.[1];
  if (words && c.reason_code === "FRONT_MATTER_ROLE_UNRESOLVED")
    return `“${words}” is printed near the title, and Roarly can’t tell what it is. It will be read as ordinary text, which is usually fine.`;
  if (words && c.reason_code === "FOOTNOTE_BODY_UNLINKED")
    return `“${words}…” looks like a note, but no number in the text points to it. It will be read as ordinary text.`;
  return c.problem;
}

// Every language here has a voice in common screen readers. Any other can be
// typed in under Title and language.
export const LANGUAGES = [
  "en-GB", "en-US", "en-IN", "hi-IN", "bn-IN", "ta-IN", "te-IN", "mr-IN", "gu-IN", "kn-IN", "ml-IN", "pa-IN", "ur-IN",
  "ar", "zh-CN", "nl-NL", "fr-FR", "de-DE", "it-IT", "ja-JP", "ko-KR", "pl-PL", "pt-PT", "pt-BR", "ru-RU", "es-ES", "tr-TR", "cy-GB",
];
export function languageName(code: string): string {
  const [language, region] = code.split("-");
  const name = new Intl.DisplayNames(["en"], { type: "language" }).of(language) ?? code;
  return region && ["en", "pt"].includes(language) ? `${name} (${new Intl.DisplayNames(["en"], { type: "region" }).of(region)})` : name;
}
