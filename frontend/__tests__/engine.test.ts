import { answerWhileBusy } from "@/lib/engine";

const known = [{ job_id: "a", last_completed_stage: "parse_pdf" }, { job_id: "b", last_completed_stage: null }];

test("progress is answered from the last report while the engine works", () => {
  expect(JSON.parse(answerWhileBusy("GET", "/api/documents", known)!.body as string)).toEqual(known);
  expect(JSON.parse(answerWhileBusy("GET", "/api/documents/a", known)!.body as string)).toEqual(known[0]);
});

test("everything else waits for the engine", () => {
  expect(answerWhileBusy("GET", "/api/documents/a", null)).toBeNull();
  expect(answerWhileBusy("GET", "/api/documents/unknown", known)).toBeNull();
  expect(answerWhileBusy("GET", "/api/documents/a/images", known)).toBeNull();
  expect(answerWhileBusy("DELETE", "/api/documents/a", known)).toBeNull();
});
