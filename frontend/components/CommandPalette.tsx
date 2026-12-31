"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { IconSearch } from "@/components/icons";

export interface Command {
  id: string;
  label: string;
  group: string;
  hint?: string;
  run: () => void;
}

const MAX_RESULTS = 40;

/** Every word typed must appear somewhere in the command's label or group. */
export function matchCommands(commands: Command[], query: string): Command[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return commands
    .filter((c) => {
      const haystack = `${c.label} ${c.group}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    })
    .slice(0, MAX_RESULTS);
}

/** Ctrl/⌘ K: go anywhere, do anything, without leaving the keyboard. */
export function CommandPalette({
  commands,
  onOpen,
  className,
  compact = false,
}: {
  commands: Command[];
  onOpen?: () => void;
  className: string;
  compact?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const listId = useId();
  const results = useMemo(() => matchCommands(commands, query), [commands, query]);
  const active = Math.min(index, Math.max(0, results.length - 1));

  function open() {
    setQuery("");
    setIndex(0);
    onOpen?.();
    dialogRef.current?.showModal();
  }

  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  });
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (dialogRef.current?.open) dialogRef.current.close();
        else openRef.current();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function run(command: Command | undefined) {
    if (!command) return;
    dialogRef.current?.close();
    command.run();
  }

  function move(next: number) {
    setIndex(next);
    document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
  }

  return (
    <>
      <button type="button" onClick={open} aria-label="Search" title="Find a page or document (Ctrl K)" className={className}>
        <IconSearch className="h-4 w-4" />
        {!compact && <span className="hidden md:inline">Search</span>}
      </button>
      <dialog
        ref={dialogRef}
        aria-label="Search"
        onClick={(e) => e.target === dialogRef.current && dialogRef.current?.close()}
        // Shortcuts behind the dialog (a = accept, n = next...) must not hear this typing.
        onKeyDown={(e) => {
          if (!(e.ctrlKey || e.metaKey)) e.stopPropagation();
        }}
        className="mx-auto mb-auto mt-[12vh] w-[min(38rem,calc(100vw-2rem))] overflow-hidden rounded border border-border bg-surface-panel p-0 text-text-primary shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-border px-4">
          <IconSearch className="h-5 w-5 shrink-0 text-text-secondary" />
          <input
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={results.length ? `${listId}-${active}` : undefined}
            aria-label="What are you looking for?"
            placeholder="What are you looking for?"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                move((active + 1) % Math.max(1, results.length));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                move((active - 1 + results.length) % Math.max(1, results.length));
              } else if (e.key === "Enter") {
                e.preventDefault();
                run(results[active]);
              }
            }}
            className="h-14 w-full bg-transparent text-base outline-none placeholder:text-text-secondary"
          />
        </div>
        <ul id={listId} role="listbox" aria-label="Results" className="max-h-[50vh] overflow-y-auto p-2">
          {results.map((command, i) => (
            <li
              key={command.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onPointerMove={() => i !== active && setIndex(i)}
              onClick={() => run(command)}
              className={`flex cursor-pointer items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-[0.9375rem] ${
                i === active ? "bg-accent text-accent-contrast" : ""
              }`}
            >
              <span className="truncate font-medium">{command.label}</span>
              <span className={`shrink-0 text-xs ${i === active ? "" : "text-text-secondary"}`}>{command.hint ?? command.group}</span>
            </li>
          ))}
        </ul>
        {results.length === 0 && (
          <p role="status" className="px-5 pb-5 text-sm text-text-secondary">
            Nothing matches “{query}”. Try a page name or a word from a heading.
          </p>
        )}
      </dialog>
    </>
  );
}
