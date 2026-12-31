"use client";

import { useEffect } from "react";
import Link from "next/link";
import { LionMark } from "@/components/brand/Logo";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

// Next.js error boundary for everything below the root layout. A reviewer sees
// a plain, actionable message, never a raw message or stack; the full detail
// goes to the console for diagnostics.
export default function Error({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error("Unhandled application error:", error);
  }, [error]);

  return (
    <main id="main-content" className="view-in grid flex-1 place-items-center p-6">
      <div role="alert" className="max-w-lg text-center">
        <LionMark className="mx-auto h-16 w-16" />
        <h1 className="mt-6 text-3xl display">Something went wrong on our side</h1>
        <p className="mt-3 text-text-secondary">
          Your answers so far are saved. Try again, or go back and open the document afresh.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={reset} className="btn btn-primary">Try again</button>
          <Link href="/documents" className="btn btn-quiet">My documents</Link>
        </div>
        {error.digest && <p className="mt-6 text-sm text-text-secondary">Reference: {error.digest}</p>}
      </div>
    </main>
  );
}
