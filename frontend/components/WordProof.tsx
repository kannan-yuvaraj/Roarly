"use client";

import { useEffect, useState } from "react";
import { api, type WordPlace, type WordProof as Proof } from "@/lib/api";
import { CountUp } from "@/components/motion";

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

function pagesText(pages: number[]): string {
  if (pages.length === 1) return `Page ${pages[0]} is a picture`;
  const shown = pages.slice(0, 6).join(", ");
  return `Pages ${shown}${pages.length > 6 ? ` and ${pages.length - 6} more` : ""} are pictures`;
}

/** Is every word of the PDF in the Word file? `version` re-checks after a change. */
export function WordProof({ jobId, version, headingLevel: Heading = "h3" }: { jobId: string; version: number | null; headingLevel?: "h2" | "h3" }) {
  const [proof, setProof] = useState<Proof | "failed" | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.getWordProof(jobId).then((p) => !cancelled && setProof(p), () => !cancelled && setProof("failed"));
    return () => {
      cancelled = true;
    };
  }, [jobId, version]);

  if (proof === null) return <p role="status" className="text-text-secondary">Comparing every word with your PDF…</p>;
  if (proof === "failed") return <p role="status" className="text-text-secondary">Roarly couldn’t compare the words just now. Your download isn’t affected.</p>;
  if (proof.status !== "checked") {
    return (
      <div>
        <Heading className="display text-2xl">The words can’t be proved for this one</Heading>
        <p className="mt-2 max-w-[56ch] text-text-secondary">
          {proof.status === "scanned"
            ? "Your PDF is a scan, so it is made of pictures and has no words to compare with. Roarly read them by eye, so to speak. Listen to it once, with names and numbers in mind."
            : "The original PDF is no longer here to compare with."}
        </p>
      </div>
    );
  }

  const jumbled = proof.out_of_order_pages.length > 0;
  const places = proof.changed.length + proof.missing.length + proof.added.length;
  return (
    <div>
      <Heading className="display text-2xl leading-tight">
        {proof.places === 0 ? (jumbled ? "Every word is there, but not in order." : "Nothing changed. Every word is there.") : `${plural(proof.places, "place")} to compare with your PDF`}
      </Heading>
      <p className="mt-2 max-w-[56ch] text-text-secondary">
        Roarly looked for each word of your PDF in the Word file and found{" "}
        <strong className="text-text-primary"><CountUp value={proof.matched} /> of {proof.total.toLocaleString("en")}</strong>.
        {proof.left_out > 0 && " Page headers, page numbers and words inside pictures are left out on purpose."}
        {proof.unread_pages.length > 0 && ` ${pagesText(proof.unread_pages)}, so nothing there could be compared.`}
      </p>
      {jumbled && (
        <p className="mt-3 max-w-[56ch] border-l-4 border-warning pl-4">
          On page {proof.out_of_order_pages.join(", ")} the lines don’t follow on from one another as they do in your PDF.
          Listen to {proof.out_of_order_pages.length === 1 ? "that page" : "those pages"} before you share it.
        </p>
      )}
      {proof.places > 0 && (
        <details className="mt-3">
          <summary className="link inline-flex min-h-11 cursor-pointer items-center">Show me {proof.places === 1 ? "it" : "them"}</summary>
          <ul className="mt-2 max-w-[60ch] divide-y divide-border border-y border-border">
            {proof.changed.map((p, i) => <Place key={`c${i}`} place={p} says="Your PDF has this" now={p.now} />)}
            {proof.missing.map((p, i) => <Place key={`m${i}`} place={p} says="Not in the Word file" />)}
            {proof.added.map((p, i) => <Place key={`a${i}`} place={p} says="Only in the Word file" />)}
          </ul>
          <p className="mt-3 text-text-secondary">
            {proof.places > places && `These are the first ${places}. `}Wording you changed yourself shows up here too.
          </p>
        </details>
      )}
    </div>
  );
}

function Place({ place, says, now }: { place: WordPlace; says: string; now?: string }) {
  return (
    <li className="py-3.5">
      <p className="text-sm font-semibold text-text-secondary">{says}{place.page ? `, page ${place.page}` : ", in the notes"}</p>
      <p className="mt-0.5 [overflow-wrap:anywhere]">
        …{place.before} <strong className="bg-warning/20 px-1">{place.words}</strong> {place.after}…
      </p>
      {now && <p className="mt-0.5">The Word file says <strong>{now}</strong></p>}
    </li>
  );
}
