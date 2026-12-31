import { render, screen } from "@testing-library/react";
import { axe } from "jest-axe";
import { WordProof } from "@/components/WordProof";
import { api, type WordProof as Proof } from "@/lib/api";

const checked = { status: "checked", pages: 3, unread_pages: [], out_of_order_pages: [], total: 1200, matched: 1200, left_out: 0, changed: [], missing: [], added: [], added_total: 0, places: 0 } as Proof;
const show = async (proof: object) => {
  jest.spyOn(api, "getWordProof").mockResolvedValue({ ...checked, ...proof } as Proof);
  return render(<main><h1>a</h1><h2>b</h2><WordProof jobId="j" version={1} /></main>);
};
afterEach(() => jest.restoreAllMocks());

test("all words there, in order", async () => {
  const { container } = await show({});
  expect(await screen.findByRole("heading", { name: "Nothing changed. Every word is there." })).toBeInTheDocument();
  expect(await axe(container)).toHaveNoViolations();
});

test("a jumbled page is never called perfect", async () => {
  await show({ out_of_order_pages: [2] });
  expect(await screen.findByRole("heading", { name: "Every word is there, but not in order." })).toBeInTheDocument();
  expect(screen.queryByText(/Nothing changed/)).toBeNull();
});

test("a changed word shows both versions; a scan claims nothing", async () => {
  const { container, unmount } = await show({ matched: 1199, places: 1, changed: [{ page: 2, before: "their", words: "beliefs", after: "about", count: 1, now: "beleifs" }] });
  expect(await screen.findByRole("heading", { name: "1 place to compare with your PDF" })).toBeInTheDocument();
  expect(container).toHaveTextContent("The Word file says beleifs");
  unmount();
  await show({ status: "scanned" });
  expect(await screen.findByRole("heading", { name: /can’t be proved/ })).toBeInTheDocument();
});
