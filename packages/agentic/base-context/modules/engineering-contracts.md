---
description: Strict typing, modularity, explicit data contracts, and fail-fast hygiene baseline
---
# Engineering & Data Contracts

Anchored org rule IDs live in the pinned engineering-rfcs manifest; apply this checklist during implementation and review.

<!-- rule:RFC-001-TS-NO-ANY -->
<!-- rule:RFC-001-TS-NO-SUPPRESSION -->
<!-- rule:RFC-001-NO-DOUBLE-CAST -->
## Strict typing baseline

- Never write explicit `any`, `@ts-ignore`, `@ts-expect-error`, or `@ts-nocheck` in TypeScript.
- Avoid `as unknown as` double casts outside documented boundary bridges; prefer narrow guards and typed adapters.
- Prefer strongly typed languages/annotations over untyped scripts once automation parses data, branches, or calls APIs (`RFC-001-STRONGLY-TYPED-FIRST`).

<!-- rule:RFC-001-MODULARITY-TARGET -->
<!-- rule:RFC-001-MODULARITY-CEILING -->
<!-- rule:RFC-001-SEMANTIC-READABILITY -->
## Modularity & readability

- Keep non-test source files cohesive at `<= 150` LOC soft and `<= 250` LOC hard; one exported class per file; barrels in source subdirectories.
- Write JSDoc on exported interfaces, object types, and contracts; place fail-fast guards before allocation and separate logical phases with single blank lines.
- Decompose by splitting into linked cohesive files; never truncate meaning to satisfy a size budget (`RFC-001-LOSSLESS-MODULAR-DECOMPOSITION`).

<!-- rule:RFC-001-EXPLICIT-DATA-CONTRACTS -->
<!-- rule:RFC-001-BACKWARDS-COMPAT-ADDITIVE -->
<!-- rule:RFC-002-NO-FILE-LINK-DEPS -->
## Contracts & compatibility

- Configurable packages, CLIs, presets, and schemas document types, defaults, merge behavior, precedence, flags/env vars, exit codes, and exported interfaces.
- Evolve additively with documented `@deprecated` shims and a sunset path; avoid cross-repo `file:../` dependency links in package manifests.
- Validate external identity/protocol claims against provider config or live metadata instead of assuming legacy formats (`RFC-004-EXTERNAL-CLAIM-VALIDATION`).

<!-- rule:RFC-001-NO-EMPTY-CATCH -->
<!-- rule:RFC-001-NO-CONTROLLER-ENV -->
<!-- rule:RFC-001-NO-COVERAGE-AUTOUPDATE -->
<!-- rule:RFC-004-NO-PLACEHOLDER-STUBS -->
## Fail-fast hygiene

- Never ship silent uncommented empty `catch` blocks or unimplemented `TODO: implement` / `Not implemented` production stubs.
- Do not read `process.env` directly inside controllers; inject configuration through composition roots.
- Never auto-mutate coverage thresholds; keep package/module dependency graphs acyclic (`RFC-001-NO-CYCLES`).

## Isolation seams

- Keep platform/device detection inside dedicated `platform/` modules and read application state through selectors (`RFC-001-ZERO-PLATFORM-LEAK`, `RFC-001-SELECTOR-ONLY-STATE`).
- Keep cloud/provider adapters thin over portable capability contracts (`RFC-002-CLOUD-AGNOSTIC-BOUNDARY`, `RFC-003-PROVIDER-AGNOSTIC-SECURITY-PORTS`).
