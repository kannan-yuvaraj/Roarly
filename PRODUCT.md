# Product

## Register
product

## Users
Professional accessibility remediators and technical/legal document reviewers who spend 8-10 hours a day inside Roarly verifying and repairing PDF→DOCX accessibility compliance (WCAG). Expert, repeat, high-frequency users.

Since the Roarly redesign, also anyone with one PDF to make accessible: a lecturer, a charity, a council office. They arrive once, need to understand the result without training, and mostly meet the home page and the simple steps (Answer, Listen, Download). Every document opens there; "All tools" is one click away and is remembered.

## Product Purpose
Roarly is a professional Accessibility Verification & Document Remediation Workstation — not a PDF editor, DOCX editor, Markdown editor, or OCR tool. It exists so remediators can detect, review, compare, repair, verify, and export accessibility fixes for one document at a time, with the document itself always dominating the interface. Success = a reviewer never thinks "I am navigating pages," only "I am reviewing accessibility."

## Brand Personality
Name: **Roarly**, from RAWRS. Line: "Turn a PDF into something everyone can read." Plain-spoken, warm, sure of itself. The home page, the simple steps and Listen carry the personality; "All tools" stays calm and dense.

The one visual idea is the paper lion: a page is cut out of paper, finds its voice, and reads itself aloud. Marigold is the voice and nothing else. The plan is in `docs/REDESIGN.md`; the rules are in `frontend/README.md`, *Design system*.

## Anti-references
Bootstrap-style admin dashboards, Jira, SharePoint, generic analytics dashboards, enterprise CRUD shells, hero-metric SaaS dashboard cards, multi-tenant SaaS marketing funnels (sign-in/pricing/trials) — Roarly is local-first and single-reviewer by deliberate architecture decision, not a gap.

## Design Principles
- The document dominates; chrome exists only to support reviewing it.
- One interaction model per workflow — extend proven patterns before inventing new ones.
- Every click, second, and cognitive decision removed is a real win at 8-10hr/day scale.
- Never look AI-generated: intentional hierarchy over generic cards/metrics/gradients.
- Accessibility is not a feature of this product, it is the product — its own UI must model the standard it enforces.

## Accessibility & Inclusion
WCAG 2.2 AA minimum for Roarly's own interface (the product audits others against this standard and must not fail it itself). Full keyboard operability, screen-reader-correct semantics, reduced-motion support, no color-only signaling.
