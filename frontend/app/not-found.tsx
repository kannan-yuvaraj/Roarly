import type { Metadata } from "next";
import Link from "next/link";
import { LivelyLion } from "@/components/play/LivelyLion";
import { Scribble } from "@/components/play/Scribble";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main id="main-content" className="on-brand view-in grid flex-1 place-items-center bg-brand p-6 text-brand-ink">
      <div className="w-full max-w-xl text-center">
        <LivelyLion className="relative z-0 mx-auto -mb-6 w-64" />
        <Scribble />
        <h1 className="mt-8 text-4xl display sm:text-5xl">This page is blank</h1>
        <p className="mt-4 text-lg">We looked, and there is nothing here to read. The link may be old or have a typing slip in it. Draw on the page if you like.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn btn-primary">Back to the start</Link>
          <Link href="/documents" className="btn btn-quiet">My documents</Link>
        </div>
      </div>
    </main>
  );
}
