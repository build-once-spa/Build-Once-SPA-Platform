---
description: How the portable AI context pack works: sources, sync, check, handoff, size budget
---
# Working with the context pack

- Sources live in `.ai/`: `core.md` (always loaded, at most 16,384 bytes), `modules/*.md` (on-demand, one-line `description` front matter), `modules/environment.md` (dated facts).
- Run `npm run context:sync` after any edit; it regenerates `AGENTS.md`, `CLAUDE.md`, and `GEMINI.md` with RFC pins read from the manifest.
- Run `npm run context:check` to detect adapter drift, budget overruns, stale pins, local absolute paths, and secret-like tokens. Stale environment facts only warn.
- Run `node packages/governance/bin/cli.mjs context handoff --notes <file>` at a model switch, `/compact`, or end of session. The ledger (`.ai/handoff.md`) is gitignored and never part of the always-loaded context.
- Never hand-type an RFC version here; `context check` rejects it.
