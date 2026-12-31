// The one place where the product's internal names become everyday words.
import type { AccessibilityReport } from "@/lib/api";
import type { ReadinessLabel } from "@/lib/readinessState";

export const READINESS_WORDS: Record<ReadinessLabel, string> = {
  "Export Ready": "Ready to use",
  "Needs Review": "Needs your answer",
  Blocked: "Not ready yet",
  Validating: "Checking",
  "Validation unavailable": "Couldn’t be checked",
};

const TYPE_WORDS: Record<string, string> = {
  heading: "Heading",
  image: "Picture",
  figure: "Picture",
  table: "Table",
  list: "List",
  footnote: "Footnote",
  callout: "Boxed text",
  equation: "Equation",
  paragraph: "Wording",
  text_block: "Wording",
  ocr_text: "Scanned text",
  caption: "Caption",
  metadata: "Title and language",
  reading_order: "Reading order",
  page_label: "Page number",
  front_matter: "Opening pages",
};

export function typeWord(objectType: string): string {
  return TYPE_WORDS[objectType] ?? objectType.charAt(0).toUpperCase() + objectType.slice(1).replace(/_/g, " ");
}

const TYPE_TOOL: Record<string, string> = {
  heading: "headings", image: "images", figure: "images", table: "tables", list: "lists", footnote: "footnotes",
  callout: "callouts", equation: "equations", metadata: "metadata", reading_order: "reading-order", page_label: "page-labels",
};
/** The tool in the full workspace that edits this kind of thing; the document itself for plain text. */
export const toolFor = (objectType: string) => TYPE_TOOL[objectType] ?? "";

/** HEADING_LEVEL_MISMATCH -> "heading level mismatch": readable, still searchable. */
export const codeWords = (code: string) => code.replace(/_/g, " ").toLowerCase();

// What an accessibility category means for a listener, and the tool that fixes it.
const CATEGORY: Record<string, { sentence: string; tool: string }> = {
  Headings: { sentence: "Some headings skip a level, which makes it harder to find your way around.", tool: "headings" },
  Images: { sentence: "Some pictures still need a description.", tool: "images" },
  Tables: { sentence: "Some tables need a title, a summary or column names.", tool: "tables" },
  Lists: { sentence: "Some lists need a look.", tool: "lists" },
  Footnotes: { sentence: "Some footnotes aren’t joined up with the text.", tool: "footnotes" },
  Callouts: { sentence: "Some boxed text needs a look.", tool: "callouts" },
  Language: { sentence: "The document doesn’t say what language it is in.", tool: "metadata" },
  Metadata: { sentence: "The document has no title.", tool: "metadata" },
  "Reading Order": { sentence: "On some pages the text may be read in the wrong order.", tool: "reading-order" },
  Review: { sentence: "Some of Roarly’s questions are still open.", tool: "corrections" },
};

export interface OpenPoint {
  category: string;
  sentence: string;
  tool: string;
  /** Roarly will not call the document ready until this is settled. */
  blocking: boolean;
  details: string[];
}

/** What still stands between this document and a good listen, one line per kind. */
export function openPoints(report: AccessibilityReport | null): OpenPoint[] {
  if (!report) return [];
  const blockers = new Set(report.blocking_failures);
  const points = new Map<string, OpenPoint>();
  for (const e of report.evaluations) {
    if (e.outcome !== "fail" && e.outcome !== "manual_review_required") continue;
    const words = CATEGORY[e.category] ?? { sentence: `${e.category}: something needs a look.`, tool: "validation" };
    const point = points.get(e.category) ?? { category: e.category, ...words, blocking: false, details: [] };
    point.details.push(e.message);
    point.blocking ||= blockers.has(e.rule_id) || (e.object_id !== null && blockers.has(`${e.rule_id}:${e.object_id}`));
    points.set(e.category, point);
  }
  return [...points.values()].sort((a, b) => Number(b.blocking) - Number(a.blocking));
}

// Every check, as someone would say it out loud. The check's own message stays
// one click away wherever this is used, because it holds the exact page and text.
const RULE_WORDS: Record<string, string> = {
  DOC_001: "Roarly couldn’t find any words in this document.",
  DOC_002: "Some of the document’s own details don’t add up.",
  DOC_003: "This document has no pages.",
  DOC_004: "An unreadable character was taken out.",
  HEADING_001: "A heading level was skipped.",
  HEADING_002: "The document has no main heading.",
  HEADING_003: "There is an empty heading.",
  HEADING_004: "The same heading appears twice.",
  HEADING_005: "There is more than one main heading.",
  META_001: "The document doesn’t say what language it is in.",
  META_002: "The document has no title.",
  PAGE_001: "A page has lost its page marker.",
  PAGE_002: "A page is missing, repeated or out of order.",
  PAGE_003: "This page may be read in the wrong order.",
  PAGE_004: "Two pages have the same printed number.",
  PAGE_005: "A page has no printed number.",
  PAGE_006: "Two sets of page numbers overlap.",
  PAGE_007: "Two different page numbers were found on this page.",
  PAGE_009: "This page had its columns mixed up. Roarly put them back in order.",
  PAGE_008: "Nobody has chosen between two page numbers yet.",
  OCR_001: "This scanned page was hard to read.",
  OCR_002: "Much of this scanned page came out as nonsense.",
  OCR_004: "Some words on this scanned page look garbled.",
  IMAGE_001: "A picture has gone missing.",
  IMAGE_002: "A picture couldn’t be read.",
  IMAGE_003: "The same picture is listed twice.",
  IMAGE_004: "A picture still needs a description.",
  IMAGE_005: "A picture didn’t make it into the Word file.",
  EQUATION_001: "An equation needs checking.",
  NOTE_001: "A footnote was found.",
  NOTE_002: "An endnote was found.",
  TABLE_001: "A table has no title.",
  TABLE_002: "A table has no short summary.",
  TABLE_003: "A table has no column names.",
  TABLE_004: "A table has a column with no name.",
  TABLE_005: "Roarly isn’t sure it read this table correctly.",
  TABLE_006: "A table has joined-up cells.",
  TABLE_007: "A table was found that has no lines around it.",
  HEADING_STRUCT_001: "A heading level was skipped.",
  HEADING_STRUCT_002: "The document has no main heading.",
  HEADING_STRUCT_003: "There is an empty heading.",
  HEADING_STRUCT_004: "There is more than one main heading.",
  IMAGE_A11Y_001: "A picture still needs a description.",
  IMAGE_A11Y_002: "A picture didn’t make it into the Word file.",
  LANG_001: "The document doesn’t say what language it is in.",
  META_A11Y_001: "The document has no title.",
  READING_ORDER_001: "A page may be read in the wrong order.",
  REVIEW_001: "Some of Roarly’s questions are still open.",
  TABLE_A11Y_001: "A table has no title.",
  TABLE_A11Y_002: "A table has no short summary.",
  TABLE_A11Y_003: "A table has no column names.",
  TABLE_A11Y_004: "A table has a column with no name.",
  TABLE_A11Y_005: "Roarly isn’t sure it read this table correctly.",
};

/** A check in plain words, from "TABLE_A11Y_004" or "TABLE_A11Y_004:table-p9-0"; undefined if it has none. */
export function ruleWords(label: string): string | undefined {
  const [rule, object] = label.split(":");
  const page = object?.match(/-p(\d+)-/)?.[1];
  const words = RULE_WORDS[rule];
  return words && page ? words.replace(/\.$/, `, on page ${page}.`) : words;
}
