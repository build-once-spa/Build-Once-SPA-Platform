---
name: oss-docs-and-demos
description: "Authors, consolidates, and visually upgrades OSS Markdown documentation and screenshot-backed DEMO.md walkthroughs using modern GitHub hero styling, single-spine problem-first framing, per-package separation, and Chromium verification."
---
# OSS Documentation & Screenshot-First Demo Workflow

- **Centered Hero (`<div align="center">`):** Keep strict order: `# Title` first, 1-sentence subtitle, Shields.io badge row, and clickable bold nav bar (`**Jump to:** ...`) with `→` / `↗` cues; use `<details>` accordions and GitHub alerts (`> [!NOTE]`, `> [!TIP]`, `> [!IMPORTANT]`).
- **Single-Spine Problem-First Framing:** Follow one top-down spine (**Problem → Standard/Requirement → Drop-In Package(s)**), separate mutually exclusive alternatives from independent opt-in layers, give each publishable package its own `README.md` + `DEMO.md`, and format Before/After cost/time tables via `@build-once-spa/docs-tooling/tables`.
- **Plain Language & Zero Dead-End Footers:** Define technical jargon on first use, replace bare `§` symbols with named section links, and end major docs with a **Where to Go Next** footer.
- **Screenshot-Backed Demos & Mermaid Hygiene:** Capture headless Chromium PNGs (`1440x900`) for happy and failure paths under `docs/demo/assets/`, verify relative links on disk, omit HTML tags in Mermaid labels, and quote labels with parentheses/brackets.
