---
name: markdown-to-pdf-docs
description: "Converts Markdown documents (playbooks, LinkedIn Featured cards, briefs, RFCs) to print-styled PDFs via headless Chrome and enforces safe .docx edits and direct-link/audience hygiene."
---
# Markdown-to-PDF & Career Document Pipeline

- **Unified PDF Export:** Use `@build-once-spa/docs-tooling/pdf` (`findChromeExecutable`, `renderHtmlToPdf`, `renderMarkdownToPdf`) or `npm run docs:pdf` (`tools/render-docs-pdf.ts`) with source-byte and timeout guards.
- **Direct Verified Targets & Link Hygiene:** Link directly to specific target pages, use relative `./sibling.md` links inside Markdown (`file://` is blocked), and prefer `target="_blank" rel="noopener noreferrer"` when HTML target control is supported.
- **Calibrated Odds & Verified Contacts:** Include explicit calibrated percentage ranges with baseline assumptions in career/financial briefs, and never fabricate unverified email addresses.
- **Audience Isolation & Sibling PDF Freshness:** Keep personal/dispute files outside Git repositories, rebuild existing sibling `.pdf` files in the same turn (`pdf_mtime >= md_mtime`), and verify `%PDF-` header and non-empty output.
- **Structural Impact Metrics:** Lead engineering dossiers with architectural fan-out, complexity reduction, reliability, and test/type-safety hardening before raw LOC footnotes.
