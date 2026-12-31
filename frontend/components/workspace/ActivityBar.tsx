"use client";

// Every tool in the full workspace, by name, grouped by what you would want it
// for. On narrow screens it is the "Tools" pane.
import type { ComponentType } from "react";
import type { NavSection } from "@/components/workspace/SemanticNavTree";
import {
  IconCallout,
  IconCorrections,
  IconDocument,
  IconEquation,
  IconExport,
  IconFootnote,
  IconHeading,
  IconImage,
  IconList,
  IconMetadata,
  IconOcr,
  IconOverview,
  IconPageLabel,
  IconReadiness,
  IconReadingOrder,
  IconTable,
  IconValidation,
} from "@/components/icons";

const SECTION_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  overview: IconOverview,
  validation: IconValidation,
  images: IconImage,
  tables: IconTable,
  headings: IconHeading,
  footnotes: IconFootnote,
  lists: IconList,
  callouts: IconCallout,
  equations: IconEquation,
  metadata: IconMetadata,
  ocr: IconOcr,
  "reading-order": IconReadingOrder,
  "page-labels": IconPageLabel,
  corrections: IconCorrections,
  readiness: IconReadiness,
  "export-center": IconExport,
};

type Props = {
  sections: NavSection[];
  activeSpecialView: string | null;
  onSelect: (id: string) => void;
};

export function ActivityBar({ sections, activeSpecialView, onSelect }: Props) {
  const groups = [...new Set(sections.map((s) => s.group ?? ""))];
  return (
    <nav aria-label="Tools" className="w-full shrink-0 overflow-y-auto bg-surface-panel p-2 lg:w-52 lg:border-r lg:border-border">
      <ToolButton label="The document" Icon={IconDocument} isActive={!activeSpecialView} onClick={() => onSelect("")} />
      {groups.map((group) => (
        <div key={group} role={group ? "group" : undefined} aria-label={group || undefined}>
          {group && <p aria-hidden="true" className="px-2.5 pb-1 pt-4 text-sm text-text-secondary">{group}</p>}
          {sections.filter((s) => (s.group ?? "") === group).map((section) => (
            <ToolButton
              key={section.id}
              label={section.label}
              Icon={SECTION_ICONS[section.id] ?? IconDocument}
              count={section.count}
              urgentCount={section.urgentCount}
              isActive={activeSpecialView === section.id}
              onClick={() => onSelect(section.id)}
            />
          ))}
        </div>
      ))}
    </nav>
  );
}

function ToolButton({ label, Icon, count, urgentCount, isActive, onClick }: {
  label: string;
  Icon: ComponentType<{ className?: string }>;
  count?: number;
  urgentCount?: number;
  isActive: boolean;
  onClick: () => void;
}) {
  const spoken = [label, urgentCount ? `${urgentCount} need attention` : count != null ? `${count}` : ""].filter(Boolean).join(", ");
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={isActive}
      aria-label={spoken}
      className={`flex min-h-9 w-full items-center gap-2.5 px-2.5 text-left text-[0.9375rem] max-lg:min-h-11 ${
        isActive ? "bg-accent font-bold text-accent-contrast" : "text-text-primary hover:bg-hover-row"
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="flex-1 truncate">{label}</span>
      {!!(urgentCount || count) && (
        <span aria-hidden="true" className={`shrink-0 text-sm tabular-nums ${urgentCount ? "font-bold underline decoration-2 underline-offset-2" : isActive ? "" : "text-text-secondary"}`}>
          {urgentCount || count}
        </span>
      )}
    </button>
  );
}
