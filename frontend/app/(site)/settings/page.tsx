"use client";

import { IN_BROWSER } from "@/lib/engine";
import { useEffect, useState } from "react";
import { api, ApiError, type AiStatus } from "@/lib/api";
import { Glide } from "@/components/motion";
import { useTheme, type Comfort } from "@/lib/theme/ThemeProvider";
import pkg from "@/package.json";

// Everything shown is real: theme and comfort are this device's own state, AI
// status comes from GET /api/ai/status, and the version is package.json's.

function Choice<T extends string | number>({ label, help, value, options, onChange }: {
  label: string;
  help: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b border-border py-5 last:border-b-0">
      <div className="max-w-[48ch]">
        <h3 className="text-xl font-bold">{label}</h3>
        <p className="text-[0.9375rem] text-text-secondary">{help}</p>
      </div>
      <div role="group" aria-label={label} className="relative flex rounded-lg bg-surface-elevated p-1">
        <Glide active={String(value)} className="rounded-md bg-accent" />
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => option.value !== value && onChange(option.value)}
            className={`relative z-10 min-h-10 rounded-md px-4 text-sm font-bold ${
              option.value === value ? "text-accent-contrast" : "text-text-secondary hover:text-text-primary"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { theme, toggleTheme, comfort, setComfort } = useTheme();
  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.getAiStatus().then(
      (status) => !cancelled && setAiStatus(status),
      (err: unknown) =>
        !cancelled &&
        setAiError(
          err instanceof ApiError
            ? `The server answered, but its status check failed (${err.status}).`
            : "The server is not answering."
        )
    );
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-5 py-14 sm:px-8">
      <h1 className="display text-5xl sm:text-6xl">Make yourself comfortable</h1>

      <section aria-labelledby="comfort-heading" className="mt-4">
        <h2 id="comfort-heading" className="sr-only">How Roarly looks and moves</h2>
        <p className="max-w-[46ch] text-lg text-text-secondary">These settings only change this device. Try them, nothing can go wrong.</p>
        <div className="mt-8 border-t-2 border-text-primary">
          <Choice
            label="Light or dark"
            help="Whichever is kinder to your eyes."
            value={theme}
            options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]}
            onChange={toggleTheme}
          />
          <Choice<Comfort["motion"]>
            label="Movement"
            help="Calm keeps everything still. If your device already asks for less movement, Roarly does that by itself."
            value={comfort.motion}
            options={[{ value: "system", label: "Lively" }, { value: "calm", label: "Calm" }]}
            onChange={(motion) => setComfort({ motion })}
          />
          <Choice<Comfort["textSize"]>
            label="Text size"
            help="Makes everything on screen bigger."
            value={comfort.textSize}
            options={[{ value: 100, label: "Normal" }, { value: 112, label: "Large" }, { value: 125, label: "Larger" }]}
            onChange={(textSize) => setComfort({ textSize })}
          />
          <Choice<Comfort["spacing"]>
            label="Room between the lines"
            help="More space between letters, words and lines."
            value={comfort.spacing}
            options={[{ value: "normal", label: "Normal" }, { value: "relaxed", label: "Roomy" }]}
            onChange={(spacing) => setComfort({ spacing })}
          />
        </div>
      </section>

      <details className="mt-12 max-w-[44rem]">
        <summary className="cursor-pointer select-none text-lg font-bold underline underline-offset-4">For whoever runs this site</summary>
        <dl className="mt-5 grid gap-x-8 gap-y-3 border-l-4 border-border-strong pl-5 sm:grid-cols-[auto_1fr]">
          <dt className="font-bold">Server address</dt>
          <dd className="break-all font-mono text-[0.9375rem]">{IN_BROWSER ? "None. Roarly runs inside this browser." : api.baseUrl}</dd>
          <dt className="font-bold">Picture descriptions</dt>
          <dd role="status">
            {!aiStatus && !aiError && <span className="skeleton inline-block h-5 w-48 align-middle"><span className="sr-only">Checking…</span></span>}
            {aiError && <span className="text-warning">{aiError}</span>}
            {aiStatus?.available && <span className="text-success">Written by {aiStatus.provider}, then checked by you.</span>}
            {aiStatus && !aiStatus.available && (
              <span className="text-warning">
                Switched off{aiStatus.unavailable_reason ? `: ${aiStatus.unavailable_reason}` : ""}. Roarly asks people to describe pictures themselves.
              </span>
            )}
          </dd>
          <dt className="font-bold">Version</dt>
          <dd className="tabular-nums">{pkg.version}</dd>
        </dl>
        {!IN_BROWSER && <p className="mt-4 max-w-[60ch] pl-6 text-[0.9375rem] text-text-secondary">
          The address is fixed when the site is built, with <code className="font-mono">NEXT_PUBLIC_API_BASE_URL</code>.
          Documents are sent to that server and nowhere else.
        </p>}
      </details>
    </div>
  );
}
