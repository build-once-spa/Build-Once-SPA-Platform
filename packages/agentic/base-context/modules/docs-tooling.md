---
description: Problem-first plain docs, quantitative framing, doc/PR budgets, context budgets, and tooling inventory
---
# Docs & Tooling

<!-- rule:RFC-001-PROBLEM-FIRST-DOCS -->
<!-- rule:RFC-001-COLD-START-UX -->
<!-- rule:RFC-004-PORTABLE-PDF-ALONGSIDE-MARKDOWN -->
## Documentation baseline

- Frame technical designs, RFCs, and docs problem-first: concrete failure modes and costs before requirements.
- Define technical acronyms and jargon at first occurrence; keep reader-facing docs plain-language and scaffolded from intuition to formal detail.
- Use relative sibling links inside Markdown files; verify external links and include practical "Where to Go Next" orientation in longer docs.
- Always emit or refresh a sibling `.pdf` whenever creating or editing any Markdown file (outside or inside Git) via the `markdown-to-pdf-docs` skill (`md_to_pdf.py`), and surface clickable links to both flush-left (`RFC-004-PORTABLE-PDF-ALONGSIDE-MARKDOWN`).
- Keep authored Markdown within `<= 1,750` words soft / `<= 3,500` hard (rolling out CLI defaults per `RFC-001-DOC-WORD-BUDGET`), maintain concise landing `README.md` indexes in curated doc directories and synchronized package/site symbol docs, and split monoliths cleanly (`RFC-001-LOSSLESS-MODULAR-DECOMPOSITION`).

<!-- rule:RFC-001-QUANTITATIVE-ADOPTION-CASE -->
## Quantitative & structural analysis

- When alternatives exist, pair before/after comparisons with assumption-stated costs, engineering time, and operational metrics; never fabricate ungrounded numbers.
- Prefer deep structural metrics (fan-out, complexity/duplication deletion, ownership, reliability, test/type hardening) over raw commit or LOC counts.
- Apply the 6-class ecosystem propagation matrix to non-trivial changes and keep multi-perspective impact framing for decision docs (`RFC-001-ECOSYSTEM-PROPAGATION-MATRIX`, `RFC-001-UI-CRAFT-POLISH`).

<!-- rule:RFC-001-PR-DIFF-BUDGET -->
<!-- rule:RFC-001-CHANGESET-HUMAN-READABILITY -->
## PR & changeset hygiene

- Keep authored PRs within `<= 300-400` lines soft / `<= 750-1,000` hard (preset warnings may tighten); isolate formatting churn and prefer readable multi-line diffs.
- Lead changesets and PR descriptions with plain-English what-changed and why; keep generated/provenance fields accurate and linked to issues.

<!-- rule:RFC-006-CONTEXT-BUDGET -->
<!-- rule:RFC-006-SINGLE-SOURCE-ADAPTERS -->
<!-- rule:RFC-004-SKILLS-TOOLS-INVENTORY-AND-AUDIT -->
## Context & tooling contracts

- Keep always-loaded context `<= 16,384` bytes with overflow in indexed on-demand modules; never hand-edit generated vendor adapters.
- Generate vendor adapters from one canonical source and verify the source → dist → installed chain (including global module directories `~/.config/ai-context/modules` and `~/.config/ai-context/base-modules` so clean-room non-repo sessions resolve rule modules cleanly); derive manifest pins from a manifest instead of hand-typing versions.
- Maintain an inventoried, reuse-first, usage-audited catalog of skills/tools/tasks; close gaps and prune stale entries (`RFC-004-SKILLS-TOOLS-INVENTORY-AND-AUDIT`).
- Scope focused profiles to minimal per-task modules and least-privilege tool floors (`RFC-007-FOCUSED-CONTEXT-PROFILES`, `RFC-007-LEAST-PRIVILEGE-TOOL-FLOOR`).
