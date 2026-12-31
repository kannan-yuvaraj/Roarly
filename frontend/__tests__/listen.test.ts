import { speakInline, splitForSpeech, toPassages } from "@/lib/listen";

const DECORATIVE = "d".repeat(32);
const context = {
  decorativeImages: new Set([DECORATIVE]),
  pageForLabel: (label: string) => (label === "343" ? 2 : null),
};

const DOCUMENT = `###### 343

# Abstract

Two lines of
one **paragraph**.[^p16-1]

### Too deep

![](outputs/images/x/page1_img1_${DECORATIVE}.png)

![A chart](outputs/images/x/page1_img2_${"a".repeat(32)}.png)

![](outputs/images/x/page1_img3_${"b".repeat(32)}.png)

<!-- table-id: t1 -->

| Item | |
| --- | --- |
| Recall | 8 |

- first
2. second

[^p16-1]: See *Borg* (2001).`;

test("announces a document the way a screen reader does, in reading order", () => {
  const passages = toPassages(DOCUMENT, context);
  expect(passages.map((p) => p.text)).toEqual([
    "Page 343.",
    "Heading level 1. Abstract",
    "Two lines of one paragraph. (note 1)",
    "Heading level 3. Too deep",
    "Image. A chart",
    "Image, no description.",
    "Table, 2 columns, 1 row. Item: Recall, 8.",
    "Bullet. first",
    "2. second",
    "Note 1. See Borg (2001).",
  ]);
  expect(passages[2]).toMatchObject({ line: 5, page: 2 });
});

test("marks only the places a listener would be left guessing", () => {
  const problems = toPassages(DOCUMENT, context).filter((p) => p.problem);
  expect(problems.map((p) => p.problem)).toEqual([
    "Heading level jumps from 1 to 3.",
    "This image has no description.",
    "1 of 2 columns have no header, so their cells are read without context.",
  ]);
});

test("speaks inline Markdown as words", () => {
  expect(speakInline("a **b** _c_ [site](https://x.y) snake_case 5\\*3")).toBe("a b c site, link, snake_case 5*3");
});

test("splits long passages without losing a word", () => {
  const text = Array.from({ length: 120 }, (_, i) => `word${i}${i % 9 ? "" : "."}`).join(" ");
  const parts = splitForSpeech(text);
  expect(parts.every((p) => p.length <= 220)).toBe(true);
  expect(parts.join(" ")).toBe(text);
});
