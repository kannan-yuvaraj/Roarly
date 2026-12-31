import { act, fireEvent, render, screen } from "@testing-library/react";
import { axe } from "jest-axe";
import { GuidedView } from "@/components/guide/GuidedView";
import { api, type CorrectionItem, type ImageItem, type JobSummary, type MetadataItem, type TableItem } from "@/lib/api";
import { buildQuestions, describeTable, explainFix, likelyLanguage, writtenDescription } from "@/lib/questions";
import { openPoints, ruleWords } from "@/lib/plainWords";
import { DocumentDataProvider, useDocumentDispatch } from "@/lib/store/DocumentDataContext";
import { PdfViewportProvider } from "@/lib/store/PdfViewportContext";
import { ToastProvider } from "@/components/Toast";
import { ThemeProvider } from "@/lib/theme/ThemeProvider";
import { useEffect, useState } from "react";

const metadata: MetadataItem = { filename: "a.pdf", page_count: 1, image_count: 1, language: null, title: "A", author: null, subject: null };
const image = (id: string, status: string | null, failed = false) =>
  ({ image_id: id, page_number: 2, url: null, extraction_failed: failed, bbox: null, figure: { alt_text: null, ai_description: null, alt_text_status: status } }) as unknown as ImageItem;
const fix = (id: string, over: Partial<CorrectionItem> = {}) =>
  ({
    correction_id: id, object_type: "heading", object_id: "1", field: "level", problem: "p", current_value: "Heading level 3", suggested_value: "Heading level 2",
    reason: "", confidence: 0.9, evidence: [], status: "proposed", created_at: "", reviewed_at: null, reviewer_notes: null, rule_id: "R", severity: "warning",
    page_number: 4, reason_code: "HEADING_LEVEL_MISMATCH", decision_basis: "judgement", ...over,
  }) as CorrectionItem;
const job = { job_id: "j", filename: "a.pdf", status: "complete", docx_available: true, pdf_available: true, markdown_available: true, report_available: true, document_version: 1, docx_generated_at_version: 1 } as JobSummary;

test("only what a person has to decide becomes a question", () => {
  const images = [image("undescribed", null), image("suggested", "ai_generated"), image("done", "approved"), image("decor", "decorative"), image("broken", null, true)];
  const questions = buildQuestions(metadata, images, [fix("open"), fix("settled", { status: "accepted" }), fix("undone", { status: "reverted" })]);
  expect(questions.map((q) => q.id)).toEqual(["language", "undescribed", "suggested", "open", "undone"]);
  expect(buildQuestions(null, [], [])).toEqual([]);
});

test("open points speak plainly, lead with what blocks, and keep the original messages", () => {
  const evaluation = (category: string, rule_id: string, object_id: string | null = null) => ({ category, rule_id, object_id, outcome: "fail", message: `${rule_id} message` });
  const points = openPoints({ blocking_failures: ["T:1"], evaluations: [evaluation("Headings", "H"), evaluation("Tables", "T", "1"), { ...evaluation("Lists", "L"), outcome: "pass" }] } as never);
  expect(points.map((p) => [p.category, p.blocking, p.tool])).toEqual([["Tables", true, "tables"], ["Headings", false, "headings"]]);
  expect(points[0].details).toEqual(["T message"]);
});

test("Roarly offers its own answer wherever it can read one", () => {
  expect(likelyLanguage("en", "en-IN")).toBe("en-IN");
  expect(likelyLanguage("en", "ta-IN")).toBe("en-GB");
  expect(likelyLanguage("xx")).toBe("");
  const cells = (...texts: string[]) => texts.map((text, col_index) => ({ text, col_index, row_index: 0 }));
  const table = { table_id: "t", page_number: 1, col_count: 2, caption: null, summary: null, suggested_caption: "Fees", rows: [{ is_header_row: true, cells: cells("Class", "Fee") }, { is_header_row: false, cells: cells("1 to 5", "6,500") }] } as unknown as TableItem;
  const [question] = buildQuestions({ ...metadata, language: "en" }, [], [], [table]);
  expect(question).toMatchObject({ kind: "table", suggested: "Fees" });
  expect(describeTable(table)).toBe("1 row and 2 columns. The columns are: Class; Fee.");
  const titled = { ...table, suggested_caption: null, rows: [{ is_header_row: true, cells: cells("Table 3. Fees", "by class.") }, ...table.rows.slice(1)] } as TableItem;
  expect(buildQuestions({ ...metadata, language: "en" }, [], [], [titled])[0]).toMatchObject({ suggested: "Table 3. Fees by class." });
  expect(describeTable(titled)).toBe("1 row and 2 columns.");
  expect(buildQuestions({ ...metadata, language: "en" }, [], [], [{ ...table, caption: "Fees", summary: "Two columns." }])).toEqual([]);
});

test("nobody is asked to approve a stand-in or to read Roarly's own notes", () => {
  const picture = image("p", "pending_review");
  picture.figure!.alt_text = "Image from page 1: description pending human review";
  expect(writtenDescription(picture)).toBe("");
  const odd = fix("o", { suggested_value: "", reason_code: "FRONT_MATTER_ROLE_UNRESOLVED", problem: "'Setting the field' sits between the body text and the title in size (15.0pt against a 10.2pt body)." });
  expect(explainFix(odd)).toMatch(/^“Setting the field” is printed near the title/);
  expect(explainFix(odd)).not.toMatch(/pt/);
});

const NONE: ImageItem[] = [];
function Load({ corrections, images }: { corrections: CorrectionItem[]; images: ImageItem[] }) {
  const dispatch = useDocumentDispatch();
  useEffect(() => {
    dispatch({ type: "SET_JOB", job });
    dispatch({
      type: "LOAD_RESULTS",
      payload: { headings: [], tables: [], images, footnotes: [], lists: [], callouts: [], equations: [], corrections, pageLabels: [], pageLabelSections: [], readingOrder: [], validationIssues: [], metadata: { ...metadata, language: "en-GB" }, pages: [], markdown: "", loadErrors: [] },
    });
  }, [dispatch, corrections, images]);
  return null;
}

const CORRECTIONS = [fix("c1"), fix("c2", { object_type: "footnote", reason_code: "FOOTNOTE_BODY_UNLINKED", suggested_value: "" })];
function Guide({ onOpenTools, images = NONE }: { onOpenTools: (view?: string) => void; images?: ImageItem[] }) {
  const [step, setStep] = useState<"questions" | "listen" | "download" | null>(null);
  return (
    <ThemeProvider><DocumentDataProvider>
      <PdfViewportProvider>
        <ToastProvider>
          <Load corrections={CORRECTIONS} images={images} />
          <main>
            <h1>a.pdf</h1>
            <GuidedView job={job} jobId="j" step={step} onStep={setStep} onOpenTools={onOpenTools} search={null} page={<p>page</p>} listen={<p>listen</p>} />
          </main>
        </ToastProvider>
      </PdfViewportProvider>
    </DocumentDataProvider></ThemeProvider>
  );
}

test("the guide asks one thing at a time, moves on when answered, and ends at the download", async () => {
  const review = jest.spyOn(api, "reviewCorrection").mockImplementation(async (_job, id) => ({ ...CORRECTIONS.find((c) => c.correction_id === id)!, status: "accepted" }));
  jest.spyOn(api, "getAccessibilityReport").mockRejectedValue(new Error("offline"));
  const onOpenTools = jest.fn();
  const { container } = render(<Guide onOpenTools={onOpenTools} />);

  expect(await screen.findByRole("heading", { name: "Should this heading be a different size?" })).toBeInTheDocument();
  expect(await axe(container)).toHaveNoViolations();
  await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Yes, change it" })));
  expect(review).toHaveBeenCalledWith("j", "c1", expect.objectContaining({ action: "accept" }));

  // No suggested value: nothing to say yes to, so it asks for a look and offers the tool.
  expect(await screen.findByRole("heading", { name: "Could you check this one?" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "It needs fixing" }));
  expect(onOpenTools).toHaveBeenCalledWith("footnotes");

  fireEvent.click(screen.getByRole("button", { name: "Not sure, come back to it" }));
  expect(screen.getByRole("heading", { name: "That’s everything for now." })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: /Download/ }));
  expect(screen.getByRole("link", { name: "Download for Word" })).toHaveAttribute("href", api.downloadUrl("j", "docx"));
  expect(screen.getByText("One question is waiting for you.")).toBeInTheDocument();
  expect(await axe(container)).toHaveNoViolations();
});

test("checks are named in words, with the page when the check knows it", () => {
  expect(ruleWords("TABLE_A11Y_001:table-p9-0")).toBe("A table has no title, on page 9.");
  expect(ruleWords("LANG_001")).toBe("The document doesn’t say what language it is in.");
  expect(ruleWords("SOMETHING_NEW_001")).toBeUndefined();
});

const PICTURES = [image("p1", null), image("p2", "ai_generated")].map((img, i) => ({ ...img, url: `/pictures/${i}.png`, figure: { ...img.figure!, ai_description: i ? "A bar chart of rainfall." : null } })) as ImageItem[];

test("a picture can be described, called decoration, or have its suggestion approved", async () => {
  jest.spyOn(api, "getAccessibilityReport").mockRejectedValue(new Error("offline"));
  const review = jest.spyOn(api, "reviewImage").mockImplementation(async (_job, id) => ({ ...PICTURES.find((p) => p.image_id === id)!, figure: { alt_text_status: "approved" } }) as ImageItem);
  const { container } = render(<Guide onOpenTools={jest.fn()} images={PICTURES} />);

  expect(await screen.findByRole("heading", { name: "What does this picture show?" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Save description" })).toBeDisabled();
  expect(await axe(container)).toHaveNoViolations();
  await act(async () => void fireEvent.click(screen.getByRole("button", { name: "It's just decoration" })));
  expect(review).toHaveBeenLastCalledWith("j", "p1", "mark_decorative", undefined);

  expect(await screen.findByRole("heading", { name: "Does this describe the picture?" })).toBeInTheDocument();
  expect(screen.getByLabelText("Description")).toHaveValue("A bar chart of rainfall.");
  await act(async () => void fireEvent.click(screen.getByRole("button", { name: "Save description" })));
  expect(review).toHaveBeenLastCalledWith("j", "p2", "approve", "A bar chart of rainfall.");
});
