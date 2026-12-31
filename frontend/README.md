# Roarly frontend

Next.js/React/TypeScript/Tailwind review platform for the Roarly accessibility remediation pipeline. Talks to the FastAPI backend in `../src/api/` at the URL in `NEXT_PUBLIC_API_BASE_URL` (`.env.local` sets `http://127.0.0.1:8001` for local development; the value is fixed at build time, so a hosted build needs the hosted API URL — see `../docs/DEPLOYMENT.md`).

**Equations:** the backend exposes `GET/PATCH /api/documents/{id}/equations` and raises `EQUATION_001` in the validation queue; the **Equations workspace** (flagged-only filter, LaTeX/number/description editing, correction history with undo) reviews them.

**Upload:** a PDF is required; a Mathpix MMD export is optional; **batch upload** queues many PDFs one at a time. **Dashboard:** `/documents` lists every processed document with counts, search and filters. **Workspace:** VS Code-style, full-width, with PDF, editable Markdown and live DOCX preview side by side; the **Export Center** composes readiness, the checklist audit and downloads. **Settings:** `/settings` has comfort options (text size, spacing, calm motion), theme, and server and AI status. **Listen** (`l`), **command palette** (`Ctrl K`), and the printable **handover report** at `/documents/[id]/report`. Tests: `npx jest --ci`, `npx tsc --noEmit`, `npm run build`.

## Getting started

```bash
npm install
npm run dev
```

**Open `http://localhost:3000` — not `http://127.0.0.1:3000` or a LAN IP.** Next.js 16's dev server blocks cross-origin dev requests (including its own hot-reload WebSocket) for any host other than the exact one it printed. Using a different host silently breaks HMR and can make the browser fall back to rapid full-page reloads, wiping in-progress form state (e.g. a file just selected in the upload form). See `next.config.ts`'s `allowedDevOrigins` and `../docs/DECISIONS_LOG.md` Part 24 for the full story.

The backend must be running separately for the app to do anything useful:

```bash
cd .. 
.venv\Scripts\activate       # Windows
uvicorn src.api.main:app --reload --port 8001
```

## Structure

- `app/` — Next.js App Router pages (`page.tsx` = upload page, `documents/page.tsx` = documents dashboard, `documents/[id]/` = per-document workspace, `settings/page.tsx` = settings, `insights/page.tsx` = what Roarly learned from remediators, see `docs/LEARNING_LOOP.md`)
- `components/` — review panels, grids, detail panels for every reviewable object type (headings, images, tables, lists, callouts, page labels, corrections)
- `components/workspace/` — the `WorkspaceShell` layout: PDF/Markdown/DOCX center-pane switcher, `SemanticNavTree`, `ContextInspectorRail`, `BottomPanel`
- `lib/api.ts` — typed client for the backend's REST API
- `lib/store/` — React context providers (document data, selection, PDF/Markdown viewport sync)
- `lib/listen.ts`, `lib/hooks/useNarrator.ts` — turns the document model into what a screen reader would say, and speaks it
- `lib/motion.ts`, `components/motion.tsx` — view transitions and the shared motion pieces
- `lib/theme/` — light/dark theme and comfort settings provider, backing the CSS custom-property tokens in `app/globals.css`

## Design system

**The paper lion:** a page is cut out of paper, finds its voice, and reads itself aloud. The full plan and its reasoning are in [`../docs/REDESIGN.md`](../docs/REDESIGN.md).

- **Colour:** sugar-paper blue (`brand`) for the masthead, petrol ink (`accent`) for actions and selection. Marigold (`mark`) is the voice: the lion, and the words being read right now. Use it for nothing else, so it keeps its meaning.
- **Shape:** flat paper with cut edges (`.sheet`, `.sheet-b`, `.cut-edge`). No gradients, blur, soft shadows or pills.
- **Type:** Young Serif (`.display`, one weight) for headlines; Atkinson Hyperlegible Next and Mono, drawn by the Braille Institute for low-vision readers, for everything else. Self-hosted at build time by `next/font`.
- **Words:** `lib/plainWords.ts` is the one place where internal names (types, categories, rule IDs) become everyday words. Add a sentence there for every new rule. Show the plain sentence first and keep the original message under a "What exactly?" disclosure.
- **Two views of a document:** `components/guide/` (Answer, Listen, Download) opens first; `components/workspace/` is "All tools". New questions for the guide go in `lib/questions.ts`.
- **Building blocks** in `app/globals.css`: `.btn` with `-primary`/`-quiet`/`-danger`, `.link`, `.field`, `.card`.
- **Motion** is CSS, view transitions and the Web Animations API, with no animation library. Utilities: `rise`, `view-in`, `card-in`, `pop`, `grow-x`, `draw`, `skeleton`, `spoken`, `on-scroll`; components: `Glide`, `CountUp`, `Burst`, `Loading`, `PaperLion`.
- **Scroll story:** `components/PaperStory.tsx` and `ReadingPace.tsx`. `lib/hooks/useScrollPlace.ts` sets one CSS variable per frame and the stylesheet does the rest. Without script, or in calm motion, both show their finished state.
- **Surprises:** `lib/play.ts` asks (`roar()`, `flyPlane()`), `components/play/Eggs.tsx` performs, `LivelyLion.tsx` is the lion that notices you. The full list is in `docs/REDESIGN.md`.
- **Calm motion:** everything above stops under `prefers-reduced-motion` or the Settings switch (`data-motion="calm"`). New motion must do the same; in scripts, check `prefersCalm()` first. Nothing may loop for more than five seconds unless it reports work in progress (WCAG 2.2.2).

## Theming

Prefer the semantic tokens in `app/globals.css` (`bg-surface-panel`, `text-text-secondary`, `bg-accent`, `text-danger`, etc.) over raw Tailwind palette classes (`gray-*`, `blue-*`, ...) in any new or edited component — the raw classes have no `dark:` handling and will render incorrectly when a user switches themes via `ThemeToggle`.

## Build

```bash
npm run build   # production build — also the fastest way to catch a TypeScript error
npm run start   # serve the production build locally
```

See `../README.md` and `../docs/DOCUMENTATION_MAP.md` for the rest of the project's documentation.
