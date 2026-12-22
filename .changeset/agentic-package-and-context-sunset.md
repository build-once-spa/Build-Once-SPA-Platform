---
"@build-once-spa/governance": patch
---

### What Changed & Why It Matters

Introduces `@build-once-spa/agentic@0.1.0` (`build-once-agentic context <init|sync|check|handoff>`) as the dedicated home for model-agnostic AI context packs and upcoming agentic orchestration (`ADR-0001`, `#58`, `#59`).

- **`@build-once-spa/governance`**: Marks `build-once-gov context` and `governance/src/context` exports as `@deprecated` with a stderr notice and planned sunset in `@build-once-spa/governance@0.2.0` (`RFC-001 §7.4`), keeping `0.1.x` 100% backwards-compatible.
