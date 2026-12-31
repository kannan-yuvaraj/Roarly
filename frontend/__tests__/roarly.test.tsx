import { render, screen } from "@testing-library/react";
import { matchCommands, type Command } from "@/components/CommandPalette";
import { PipelineView } from "@/components/PipelineView";
import { api } from "@/lib/api";

const command = (label: string, group: string): Command => ({ id: label, label, group, run: () => {} });

test("the palette finds commands by name or group, in any word order", () => {
  const all = [command("Open documents", "Go to"), command("Switch to dark theme", "Appearance")];
  const found = (query: string) => matchCommands(all, query).map((c) => c.label);
  expect(found("")).toHaveLength(2);
  expect(found("theme dark")).toEqual(["Switch to dark theme"]);
  expect(found("go open")).toEqual(["Open documents"]);
  expect(found("zzz")).toEqual([]);
});

test("deleting a document that is already gone counts as deleted", async () => {
  const fetchMock = jest.fn().mockResolvedValue({ ok: false, status: 404, json: async () => ({ detail: "No such document." }) });
  global.fetch = fetchMock as never;
  await expect(api.deleteDocument("job1")).resolves.toBeUndefined();
  expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/api/documents/job1"), expect.objectContaining({ method: "DELETE" }));
});

test("a document still being processed cannot be deleted, and says why", async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 409,
    json: async () => ({ detail: "This document is still being processed." }),
  }) as never;
  await expect(api.deleteDocument("job1")).rejects.toThrow("still being processed");
});

test("the pipeline marks the step that is running", () => {
  render(<PipelineView status="processing" lastStage="extract_text" />);
  expect(screen.getByRole("list").querySelectorAll('[aria-current="step"]')).toHaveLength(1);
});
