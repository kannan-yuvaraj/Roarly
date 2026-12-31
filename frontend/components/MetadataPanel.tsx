"use client";

import { useState } from "react";
import { api, type MetadataItem } from "@/lib/api";
import { LANGUAGES, languageName } from "@/lib/questions";

interface Props {
  metadata: MetadataItem;
  jobId: string;
  onUpdated: (updated: MetadataItem) => void;
}

export function MetadataPanel({ metadata, jobId, onUpdated }: Props) {
  const [language, setLanguage] = useState(metadata.language ?? "");
  const [title, setTitle] = useState(metadata.title ?? "");
  const [author, setAuthor] = useState(metadata.author ?? "");
  const [subject, setSubject] = useState(metadata.subject ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDirty =
    language !== (metadata.language ?? "") ||
    title !== (metadata.title ?? "") ||
    author !== (metadata.author ?? "") ||
    subject !== (metadata.subject ?? "");

  async function handleSave() {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const updated = await api.updateMetadata(jobId, {
        language: language || null,
        title: title || null,
        author: author || null,
        subject: subject || null,
      });
      onUpdated(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5 max-w-lg">
      <div>
        <p className="text-sm text-text-secondary mb-4">
          A listener hears the title first, and the language decides which voice reads it. Both are saved inside your Word file.
        </p>

        {/* Stats row */}
        <div className="flex gap-4 text-sm text-text-secondary mb-5 pb-4 border-b border-border">
          <span><span className="font-medium">{metadata.page_count}</span> pages</span>
          <span><span className="font-medium">{metadata.image_count}</span> pictures</span>
          <span className="text-text-secondary truncate">{metadata.filename}</span>
        </div>
      </div>

      {/* Language */}
      <div>
        <label htmlFor="meta-language" className="block text-xs font-semibold text-text-secondary mb-1">
          Language
        </label>
        <input
          id="meta-language"
          type="text"
          list="language-codes"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          placeholder="e.g. en-US, en-AU, fr-FR"
          className="w-full rounded border border-border px-2 py-1.5 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          disabled={saving}
        />
        <datalist id="language-codes">
          {LANGUAGES.map((code) => <option key={code} value={code}>{languageName(code)}</option>)}
        </datalist>
        <p className="mt-1 text-xs text-text-secondary">
          A short language code. en-GB is British English, hi-IN is Hindi, fr-FR is French.
        </p>
      </div>

      {/* Title */}
      <div>
        <label htmlFor="meta-title" className="block text-xs font-semibold text-text-secondary mb-1">
          Title
        </label>
        <input
          id="meta-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. Annual Report 2024"
          className="w-full rounded border border-border px-2 py-1.5 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          disabled={saving}
        />
        <p className="mt-1 text-xs text-text-secondary">
          The name of the document, as it is on the front page.
        </p>
      </div>

      {/* Author */}
      <div>
        <label htmlFor="meta-author" className="block text-xs font-semibold text-text-secondary mb-1">
          Author <span className="font-normal text-text-secondary">(optional)</span>
        </label>
        <input
          id="meta-author"
          type="text"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder="e.g. WinVinaya Foundation"
          className="w-full rounded border border-border px-2 py-1.5 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          disabled={saving}
        />
      </div>

      {/* Subject */}
      <div>
        <label htmlFor="meta-subject" className="block text-xs font-semibold text-text-secondary mb-1">
          Subject <span className="font-normal text-text-secondary">(optional)</span>
        </label>
        <input
          id="meta-subject"
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="e.g. Accessibility, Education"
          className="w-full rounded border border-border px-2 py-1.5 text-sm focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent"
          disabled={saving}
        />
      </div>

      {error && (
        <p className="text-sm text-danger" role="alert">{error}</p>
      )}

      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving || !isDirty}
          className="rounded bg-accent px-4 py-2 text-sm font-medium text-accent-contrast hover:opacity-90 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        {saved && (
          <p className="text-sm text-success" role="status">Saved. It will be in your next download.</p>
        )}
      </div>
    </div>
  );
}
