---
name: markdown-to-pdf-docs
description: >-
  Converts Markdown documents (playbooks, LinkedIn Featured cards, briefs, RFCs)
  to print-styled PDFs via headless Chrome and enforces safe .docx resume edits
  and direct-link/audience hygiene. Use when generating PDFs from Markdown or
  updating resumes and career documents.
---

# Markdown-to-PDF & Career Document Pipeline

## 1. One-Command Markdown to PDF

Use the bundled zero-dependency converter (renders GFM tables, fenced code blocks, nested lists, checklists, blockquotes, and clickable hyperlinks to print-styled HTML and invokes headless Google Chrome):

```bash
python3 scripts/md_to_pdf.py <input.md> <output.pdf> [--title "Document Title"] [--keep-html]
```

Options:
- `--title "..."` — Overrides HTML `<title>` (defaults to first H1 or filename).
- `--keep-html` — Saves the intermediate `.html` beside `<output.pdf>` for debugging layout.
- `--chrome "/path/to/chrome"` — Override browser binary path (auto-detects macOS Chrome/Chromium).

## 2. Document Quality & Enforced Invariants

1. **Link-Content Correspondence Invariant (Direct Verified Targets Only)**:
   - Every external link (jobs, labs, docs, listings) must point directly to the specific target page—never generic homepages.
   - **Never conflate speculative target companies with live open postings.** Before listing a role as "live/active", scrape or verify the actual ATS/page and record the **exact live title, exact location, direct posting URL, and verification date (`YYYY-MM-DD`)**. If a company has 0 matching live roles today, explicitly mark it `SPECULATIVE TODAY` and state what is actually on their board.
2. **Mechanical Link Audit Invariant**:
   - Inside `.md` files, use relative `./sibling.md` cross-links (VS Code Markdown Preview blocks `file://` URIs).
   - **Documentation link targets (`SHOULD` — where possible):** links in rendered docs/HTML default to opening in a new tab where the renderer supports target control (`target="_blank" rel="noopener noreferrer"`); when a new tab cannot be requested, fall back to a new window; where neither is possible (plain Markdown/GitHub, PDFs, terminals), keep standard same-tab behavior with a copyable URL—never inject popups/scripts or drop `noopener noreferrer`. Same-page anchors and explicit in-page navigation are exempt.
   - Run the bundled link auditor before delivering career/strategy guides:
     ```bash
     python3 scripts/audit_external_links.py <file-or-dir> --check-http
     ```
3. **Calibrated Percentage Odds Invariant**: Every career, job-search, cold-email, relocation, financial, housing, or monetization guide/brief must include explicit calibrated percentage ranges (per-option and cumulative) with transparent baseline assumptions—never omit percentages until prompted.
4. **Contact Verification Invariant**: List verified public executive/hiring-leader names, corporate domains, and direct ATS links paired with an email-verification step (Hunter.io / Apollo.io); never fabricate unverified email addresses.
5. **Strict Audience & Repo Isolation Invariant**: Keep public, forward-looking materials (LinkedIn Featured PDFs, portfolio READMEs, demo guides, resume) completely separate from private or dispute-related documents, and store all personal guides/PDFs strictly outside all Git repositories (in an external private directory outside all Git repositories).
6. **Safe `.docx` Resume Editing**:
   - Always copy the original `.docx` to a timestamped or versioned backup before modifying XML/paragraphs.
   - Verify the resulting `.docx` parses cleanly (`python3 -m zipfile -t <file.docx>`) and confirm expected text appears without mangled runs or broken formatting.
7. **Sibling PDF Freshness & Companion Export (`MUST` / `SHOULD`)**: Whenever a standalone Markdown file already has a companion `.pdf` next to it, you **MUST** rebuild that `.pdf` in the same turn (`pdf_mtime >= md_mtime`) using `md_to_pdf.py` (or the exhibit HTML-to-PDF renderer when local images are embedded) so readers never open stale exports. For newly authored standalone workspace guides, playbooks, and briefs (skipping AI harness adapter/pointer/ledger files), emit a sibling `.pdf` outside Git (or gitignored `dist-docs/*.pdf` via `npm run docs:pdf` inside repos) and verify the output starts with `%PDF-`, is non-empty, and renders cleanly.
8. **Deep Structural & Systems-Impact Metrics Default (`SHOULD`)**: In engineering dossiers, resumes, Featured cards, and legal/career briefs, lead with architectural fan-out/leverage, complexity-reduction/deletion ratios, core bus-factor ownership across layers (UI, media/DRM, backend, CI/CD, IaC, observability), incident MTTR & reliability, test/type-safety hardening, and workload-concentration equity—relegating raw commit counts and LOC strictly to secondary audit footnotes.
