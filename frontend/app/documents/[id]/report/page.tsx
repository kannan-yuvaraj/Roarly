import type { Metadata } from "next";
import { HandoverReport } from "./HandoverReport";

export const metadata: Metadata = { title: "Report" };

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <HandoverReport jobId={id} />;
}
