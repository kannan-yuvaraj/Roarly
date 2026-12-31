import { act, fireEvent, render, screen } from "@testing-library/react";
import { axe } from "jest-axe";
import { Eggs, FoldedCorner } from "@/components/play/Eggs";
import { GuessGame } from "@/components/play/GuessGame";
import { PaperStory } from "@/components/PaperStory";
import NotFound from "@/app/not-found";
import { MARGIN_NOTES } from "@/lib/play";

const type = (target: Element, word: string) => [...word].forEach((key) => fireEvent.keyDown(target, { key }));

afterEach(() => delete document.documentElement.dataset.motion);

describe("surprises", () => {
  it("roars when the word is typed, but never while someone is filling in a field", () => {
    const { container } = render(<><Eggs /><input aria-label="Answer" /></>);
    type(screen.getByLabelText("Answer"), "roar");
    expect(container.querySelector(".roar")).toBeNull();
    type(document.body, "roar");
    expect(container.querySelector(".roar")).not.toBeNull();
  });

  it("keeps still in calm motion and says so instead", () => {
    document.documentElement.dataset.motion = "calm";
    const { container } = render(<><Eggs /><FoldedCorner /></>);
    type(document.body, "roar");
    expect(container.querySelector(".roar")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Quietly");
    fireEvent.click(screen.getByRole("button", { name: /paper aeroplane/ }));
    expect(container.querySelector(".plane")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent(MARGIN_NOTES[0]);
  });
});

describe("What am I reading?", () => {
  it("rules out a wrong guess, then opens the matching explanation", async () => {
    const onReveal = jest.fn();
    const { container } = render(<GuessGame onReveal={onReveal} />);
    fireEvent.click(screen.getByRole("button", { name: "Headings" }));
    expect(screen.getByRole("button", { name: "Headings" })).toBeDisabled();
    expect(onReveal).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Tables" })));
    expect(onReveal).toHaveBeenCalledWith("Tables");
    expect(screen.getByRole("status")).toHaveTextContent("A table.");
    expect(screen.getByRole("button", { name: "Next one" })).toHaveFocus();
    expect(await axe(container)).toHaveNoViolations();
  });
});

it("tells the whole story in an ordinary list, whatever the picture is doing", async () => {
  const { container } = render(<PaperStory />);
  expect(screen.getAllByRole("listitem")).toHaveLength(3);
  expect(await axe(container)).toHaveNoViolations();
});

it("has an accessible page-not-found", async () => {
  const { container } = render(<NotFound />);
  expect(await axe(container)).toHaveNoViolations();
});
