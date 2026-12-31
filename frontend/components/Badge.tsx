type Tone = "neutral" | "success" | "warning" | "danger" | "info";

const TONE_CLASSES: Record<Tone, string> = {
  neutral: "bg-surface-elevated text-text-primary ring-border-strong/50",
  success: "bg-success/12 text-success ring-success/40",
  warning: "bg-warning/12 text-warning ring-warning/40",
  danger: "bg-danger/12 text-danger ring-danger/40",
  info: "bg-accent/12 text-accent ring-accent/40",
};

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 text-[0.8125rem] font-semibold ring-1 ring-inset ${TONE_CLASSES[tone]}`}
    >
      {children}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: "error" | "warning" | "info" }) {
  const tone: Tone = severity === "error" ? "danger" : severity === "warning" ? "warning" : "info";
  return <Badge tone={tone}>{{ error: "Must fix", warning: "Worth fixing", info: "For your information" }[severity]}</Badge>;
}

export function JobStatusBadge({ status }: { status: "queued" | "processing" | "complete" | "failed" }) {
  const tone: Tone =
    status === "complete" ? "success" : status === "failed" ? "danger" : status === "processing" ? "info" : "neutral";
  const label = status === "complete" ? "Ready" : status === "failed" ? "Didn’t work" : status === "processing" ? "Being read" : "Waiting";
  return <Badge tone={tone}>{label}</Badge>;
}

export function ConfidenceBadge({ confidence }: { confidence: "high" | "medium" | "low" | null }) {
  if (!confidence) return <Badge tone="neutral">Not scanned</Badge>;
  const tone: Tone = confidence === "high" ? "success" : confidence === "medium" ? "info" : "warning";
  return <Badge tone={tone}>{{ high: "Read clearly", medium: "Mostly clear", low: "Hard to read" }[confidence]}</Badge>;
}

export function AiUnavailableBadge({ reason }: { reason: string | null }) {
  return (
    <span title={reason ?? undefined} className="inline-flex">
      <Badge tone="warning">Can’t write descriptions right now{reason ? `: ${reason}` : ""}</Badge>
    </span>
  );
}

import type { AltTextStatus } from "@/lib/api";

export function AltTextStatusBadge({ status }: { status: AltTextStatus | null }) {
  switch (status) {
    case "approved": return <Badge tone="success">Description saved</Badge>;
    case "human_reviewed": return <Badge tone="success">Checked by a person</Badge>;
    case "ai_generated": return <Badge tone="info">Written by Roarly, please check</Badge>;
    case "pending_review": return <Badge tone="warning">Needs a description</Badge>;
    case "rejected": return <Badge tone="danger">Description refused</Badge>;
    case "decorative": return <Badge tone="neutral">Decoration, skipped</Badge>;
    case "complex": return <Badge tone="warning">Needs a longer explanation</Badge>;
    case "skipped": return <Badge tone="neutral">Left without one</Badge>;
    default: return <Badge tone="neutral">No description</Badge>;
  }
}
