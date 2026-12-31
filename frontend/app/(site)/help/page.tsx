import { IN_BROWSER } from "@/lib/engine";
import type { Metadata } from "next";
import Link from "next/link";
import { DEMO_JOB_ID } from "@/lib/api";

export const metadata: Metadata = { title: "Help" };

const QUESTIONS: { q: string; a: React.ReactNode }[] = [
  {
    q: "What is a screen reader?",
    a: "A program that reads the screen aloud. Blind people use one all day, and plenty of others listen to long documents because it is easier. It can only say what the file tells it, so a picture with no description is read as “graphic”.",
  },
  {
    q: "How long does it take?",
    a: IN_BROWSER ? "A few seconds for a short PDF, and a minute or two for a long one. The very first time, Roarly also needs a moment to load. Keep the page open until your document is done." : "A few seconds for a short PDF. Scanned pages take about 20 seconds each, and every picture Roarly describes for you adds two or three minutes. You can close the page; the document waits for you under My documents.",
  },
  {
    q: "Will it change my document’s words?",
    a: "Sometimes, where a scan was misread or a heading was missed. Small, certain repairs are made for you and listed, and the rest are put to you as questions. You can undo any of them, and your original PDF is never touched. On Download, Roarly compares every word of the Word file with your PDF and shows you each place that differs.",
  },
  {
    q: "What if I don’t know the answer to a question?",
    a: "Press “Not sure, come back to it” and carry on. You can download at any time, and Roarly tells you what is still open.",
  },
  {
    q: "Where does my document go?",
    a: IN_BROWSER ? "Nowhere. Roarly runs inside your own browser, so your PDF is never sent to anyone. Your documents are kept in this browser, on this computer: you won’t see them on another one, and clearing your browser’s data removes them, so download what you want to keep." : "To the Roarly server named in Settings, and nowhere else. Delete it under My documents and the PDF, everything made from it and all your answers are removed for good.",
  },
  ...(IN_BROWSER
    ? [{
        q: "Can it read a scan?",
        a: "Not on this website. A scan is a photograph of a page, and reading one takes more than a browser can do. The full version of Roarly, which is free to run on your own computer, can. It also writes picture descriptions for you.",
      }]
    : []),
  {
    q: "Is a finished document guaranteed to be accessible?",
    a: "No tool can promise that. Roarly checks what can be checked and asks a person about the rest. For something important, listen to it once from start to finish.",
  },
];

const WORDS: [string, string][] = [
  ["Picture description", "Also called alt text. One or two sentences that say what a picture shows."],
  ["Decoration", "A picture that adds nothing to the meaning, such as a border or a logo in the margin. It gets skipped."],
  ["Heading level", "Headings are nested like chapters and sections. Level 1 is the biggest."],
  ["Reading order", "The order the text is read in. It matters most on pages with columns."],
  ["Scanned page", "A photograph of a page. Roarly reads the letters from the picture, which is known as OCR."],
  ["Markdown", "A plain text format some websites and editors use. You can ignore it unless someone asks for it."],
  ["E-book", "The same document as an EPUB file, for phones, tablets and e-readers. The text grows to the size you like."],
  ["Accessible PDF", "A PDF with the headings, tables and descriptions built in, to the PDF/UA standard."],
];

const KEYS: [string, string][] = [
  ["Ctrl K", "Search for a page, a document or a tool"],
  ["L", "Listen to the document, or stop"],
  ["?", "Show every shortcut, inside a document"],
];

export default function HelpPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 pb-10 pt-12 sm:px-8 lg:pt-16">
      <h1 className="display max-w-[16ch] text-5xl leading-[1.02] sm:text-6xl">Ask away.</h1>
      <p className="mt-5 max-w-[50ch] text-xl text-text-secondary">
        The quickest way to see how it works is to{" "}
        <Link href={`/documents/${DEMO_JOB_ID}`} className="link">open our sample document</Link>. You can&apos;t break
        anything in it.
      </p>

      <div className="mt-14 grid gap-x-16 gap-y-14 lg:grid-cols-[1.6fr_1fr]">
        <section aria-labelledby="questions-heading">
          <h2 id="questions-heading" className="sr-only">Questions people ask</h2>
          {QUESTIONS.map((item, i) => (
            <details key={item.q} open={i === 0} className="group border-b border-border first:border-t-2 first:border-t-text-primary">
              <summary className="flex cursor-pointer list-none items-baseline justify-between gap-6 py-4 text-xl font-bold hover:text-accent">
                {item.q}
                <span aria-hidden="true" className="text-2xl leading-none group-open:rotate-45">+</span>
              </summary>
              <p className="max-w-[60ch] pb-6 text-lg leading-relaxed text-text-secondary">{item.a}</p>
            </details>
          ))}
        </section>

        <div className="space-y-12 lg:pt-1">
          <section aria-labelledby="words-heading">
            <h2 id="words-heading" className="display text-2xl">Words you may meet</h2>
            <dl className="mt-4 space-y-4">
              {WORDS.map(([word, meaning]) => (
                <div key={word}>
                  <dt className="font-bold">{word}</dt>
                  <dd className="text-text-secondary">{meaning}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section aria-labelledby="keys-heading">
            <h2 id="keys-heading" className="display text-2xl">If you like the keyboard</h2>
            <dl className="mt-4 grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-3">
              {KEYS.map(([key, does]) => (
                <div key={key} className="contents">
                  <dt><kbd className="border border-border-strong bg-surface-panel px-2 py-1 font-sans text-sm font-bold">{key}</kbd></dt>
                  <dd className="text-text-secondary">{does}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
