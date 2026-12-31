"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { api, DEMO_JOB_ID } from "@/lib/api";

// Documents are processed by a separate server that may be off (a laptop
// server run on request, or a host that is restarting). When it cannot be
// reached, say so plainly at the top of every page, rather than letting each
// panel fail with a network error.

type Status = "checking" | "online" | "offline";

export function BackendStatusNotice() {
  const [status, setStatus] = useState<Status>("checking");
  const [rechecking, setRechecking] = useState(false);
  const pathname = usePathname();

  const check = useCallback(async () => {
    setRechecking(true);
    const reachable = await api.isBackendReachable();
    setRechecking(false);
    setStatus(reachable ? "online" : "offline");
  }, []);

  useEffect(() => {
    let cancelled = false;
    api.isBackendReachable().then((reachable) => {
      if (!cancelled) setStatus(reachable ? "online" : "offline");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // The sample document needs no server, so the notice would only take space there.
  if (status === "online" || pathname.startsWith(`/documents/${DEMO_JOB_ID}`)) return null;
  if (status === "checking") {
    return (
      <p role="status" className="sr-only">
        Checking that Roarly is awake…
      </p>
    );
  }

  return (
    <section aria-labelledby="backend-offline-heading" className="view-in no-print bg-accent text-accent-contrast">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3 sm:px-8">
        <div className="min-w-0 flex-1 basis-80">
          <h2 id="backend-offline-heading" className="text-base font-bold">
            Roarly is having a rest
          </h2>
          <p className="text-[0.9375rem]">
            It can&apos;t open or fix documents just now. Nothing of yours is lost. If this message stays, ask whoever
            looks after this site to switch Roarly&apos;s server on. The{" "}
            <Link href={`/documents/${DEMO_JOB_ID}`} className="font-bold underline underline-offset-2">
              sample document
            </Link>{" "}
            still works.
          </p>
        </div>
        <button
          type="button"
          onClick={check}
          disabled={rechecking}
          className="btn shrink-0 bg-accent-contrast text-accent [&:disabled]:bg-accent-contrast [&:disabled]:text-accent"
        >
          {rechecking ? "Checking…" : "Try again"}
        </button>
      </div>
    </section>
  );
}
