import { act, fireEvent, render, screen } from "@testing-library/react";
import { BatchUpload } from "@/components/BatchUpload";
import { api, type JobSummary } from "@/lib/api";

test("a batch sends its PDFs one at a time, says what it left out, and follows each to the end", async () => {
  let sending = 0;
  let most = 0;
  jest.spyOn(api, "uploadDocument").mockImplementation(async (file) => {
    most = Math.max(most, ++sending);
    await Promise.resolve();
    sending--;
    return { job_id: file.name, filename: file.name, status: "queued" };
  });
  jest.spyOn(api, "listDocuments").mockResolvedValue([
    { job_id: "good.pdf", status: "complete" },
    { job_id: "damaged.pdf", status: "failed" },
  ] as JobSummary[]);

  render(<BatchUpload />);
  const files = ["good.pdf", "notes.txt", "damaged.pdf"].map((name) => new File(["x"], name));
  await act(async () => void fireEvent.change(screen.getByLabelText(/Choose your PDFs/), { target: { files } }));

  expect(await screen.findByText("Ready")).toBeInTheDocument();
  // The second file arrives after the first check, so the next one picks it up.
  expect(await screen.findByText("Didn’t work", {}, { timeout: 4500 })).toBeInTheDocument();
  expect(screen.getByText(/The file may be damaged/)).toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("Left out “notes.txt”");
  expect(screen.getByText(/1 of 2 ready/)).toBeInTheDocument();
  expect(most).toBe(1);
});
