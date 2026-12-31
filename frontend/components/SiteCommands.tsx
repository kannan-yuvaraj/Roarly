"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api, DEMO_JOB_ID, type JobSummary } from "@/lib/api";
import { CommandPalette, type Command } from "@/components/CommandPalette";
import { flyPlane, roar } from "@/lib/play";
import { useTheme } from "@/lib/theme/ThemeProvider";

/** The command palette on site pages: pages, theme, and every document. */
export function SiteCommands() {
  const router = useRouter();
  const { toggleTheme } = useTheme();
  const [jobs, setJobs] = useState<JobSummary[]>([]);

  const commands = useMemo<Command[]>(
    () => [
      { id: "new", label: "Fix a PDF", group: "Page", run: () => router.push("/") },
      { id: "documents", label: "My documents", group: "Page", run: () => router.push("/documents") },
      { id: "insights", label: "What Roarly has learned", group: "Page", run: () => router.push("/insights") },
      { id: "help", label: "Help", group: "Page", run: () => router.push("/help") },
      { id: "settings", label: "Settings", group: "Page", run: () => router.push("/settings") },
      { id: "sample", label: "Open the sample document", group: "Page", run: () => router.push(`/documents/${DEMO_JOB_ID}`) },
      { id: "theme", label: "Switch light or dark theme", group: "Action", run: toggleTheme },
      { id: "plane", label: "Fold a paper aeroplane", group: "Just for fun", run: () => flyPlane(null, true) },
      { id: "roar", label: "Roar", group: "Just for fun", run: roar },
      ...jobs.map((job) => ({
        id: job.job_id,
        label: job.filename,
        group: "Document",
        run: () => router.push(`/documents/${job.job_id}`),
      })),
    ],
    [jobs, router, toggleTheme]
  );

  return (
    <CommandPalette
      commands={commands}
      // Offline is not an error here: pages and actions still work.
      onOpen={() => void api.listDocuments().then(setJobs, () => undefined)}
      className="inline-flex min-h-10 items-center gap-2 px-2 font-semibold underline-offset-[0.4em] hover:underline"
    />
  );
}
