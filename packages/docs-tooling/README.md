# `@build-once-spa/docs-tooling`

Wave-0 documentation tooling (`0` runtime dependencies, `sideEffects: false`, Node `>=22.18.0`) for headless Chrome HTML/Markdown-to-PDF rendering, Markdown tables, and co-located `agentskills.io` docs/PDF skills.

| Subpath | Exports | Notes |
| :--- | :--- | :--- |
| `.` | Root barrel | Re-exports `./pdf`, `./tables`, and `./skills` contracts. |
| `./pdf` | `findChromeExecutable`, `renderHtmlToPdf`, `renderMarkdownToPdf` | Headless Chrome HTML and Markdown-to-PDF renderer with size/timeout guards. |
| `./tables` | `parseCsvRows`, `renderMarkdownTable`, `formatJsonRecordsAsMarkdownTable`, `csvToMarkdownTable` | Pure RFC-4180 CSV/JSON-to-Markdown table formatters. |
| `./skills` | `DOCS_TOOLING_SKILLS_DIR`, `readDocsToolingSkillsManifest`, `resolveDocsToolingSkillPath` | Resolves co-located `markdown-to-pdf-docs` and `oss-docs-and-demos` skills. |

- [Skills Manifest](./skills/manifest.json) — Co-located `agentskills.io` skill catalog (`schemaVersion: "1.0"`)
- [`@build-once-spa/math`](../math/README.md) — Wave-0 math primitives
