<div align="center">

# AGENTS.md — Build-Once SPA Platform

**AI agent operating contract for Layer 0 build-once runtime, Vite/Vue adapters, CDK edge hosting, deploy CLI, AST governance linter, and npm publisher.**

**Jump to:** &nbsp; [**🏠 README →**](./README.md) &nbsp;·&nbsp; [**🗺️ Codebase Tour →**](./CODEBASE_TOUR.md) &nbsp;·&nbsp; [**🎬 Demo →**](./DEMO.md) &nbsp;·&nbsp; [**🤝 Contributing →**](./CONTRIBUTING.md)

</div>

---

## Governing Standards & Mechanical Invariants

Follow the pinned org invariants (**RFC-001**, **RFC-002**, **RFC-003**, and **[RFC-004 AI Governance](https://github.com/bbcawodu/engineering-rfcs/blob/main/rfcs/rfc-004/README.md)**; exact versions are generated in the Pinned section below) across every edit:

- **Strict TypeScript (`MUST`):** Zero `: any`, `as any`, `<any>`, `@ts-ignore`, `@ts-expect-error`, or `@ts-nocheck`. Zero double casts (`as unknown as`) outside quarantined boundary files.
- **Modularity & §7.5 Readability (`MUST` / `SHOULD`):** Target `<= 150 LOC` soft / `<= 250 LOC` hard ceiling per non-test file; at most one exported class per file; barrel `index.ts` in every source subdirectory; zero sibling `foo.ts` + `foo/` shims; JSDoc on every exported `interface`, object `type`, and object-literal `const`; fail-fast guards before allocation; separate logical phases with single blank lines.
- **Post-Departure Mechanical Guardrails (`MUST`):** Zero silent empty `catch {}` blocks in production code; zero direct `process.env.*` reads inside `controllers/` (inject config via middleware DI); zero `autoUpdate: true` coverage threshold mutation; keep `.nvmrc` aligned with `package.json` `"engines"`.
- **Cloud-Agnostic & Inspectable Packaging (`MUST` / `SHOULD`):** Keep static host stamping (`stamp-static`) injectable per platform; include `"src"`, `.d.ts.map`, `.js.map`, `"@openclient/source"`, and `"repository.directory"` in publishable TypeScript packages; keep governance CLIs self-contained in `@build-once-spa/deploy-cli` (zero `../` sibling-repo paths).
- **Behavioral Testing (`MUST`):** Structure specs as `describe -> it('should <outcome> when <condition>')` covering Unit + CDK assertions + coverage gate (`80/75/80`), with zero coverage theater.
- **Pedagogical Docs & Verified Manual UI Walkthroughs (`MUST` / `SHOULD`):** Never guess or fabricate cloud/web console button names or radio options in onboarding docs (`CONTRIBUTING.md`, `DEMO.md`) — verify live official docs and list every screen, required field, email/MFA pause, and success cue explicitly; use clickable `Section N — Topic` links, 4-stage Overview-to-Isolation demos, and **Where to Go Next** footers.
- **AI Governance & Zero-Stub/Zero-Fabrication Discipline (`MUST` — RFC-004):** Never claim build/test/deploy checks pass without running them *after* the final edit; zero unimplemented `TODO: implement` / `Not implemented` stubs in production code; zero fabricated URLs, benchmarks, or cloud UI steps; keep blocking CI gates strictly deterministic (`FM-2`) and irreversible actions human-gated.
- **Quantitative Comparative Analysis — Adoption & Pedagogical (`SHOULD` — RFC-001 Section 10.7):** Pair Before-vs-After comparative analysis (including explicit trade-offs / where *not* to adopt) with assumption-stated dollar (`$/mo`, `$/yr`), engineering-time (`eng-hrs/yr`), and concrete operational/pedagogical deltas in adoption-facing READMEs, RFCs, and demos — never fabricating ungrounded numbers.

## Required Verification Before Completing Changes

```bash
npm run typecheck && npm run lint && npm run build && npm test && npm run test:cdk && npm run test:coverage:gate && npm run quality:check && npm run context:check
```

## Editing this file

This file is **generated**. Edit `.ai/core.md` (always-loaded, 16,384-byte budget) or `.ai/modules/*.md` (on-demand), then run `npm run context:sync`. `AGENTS.md`, `CLAUDE.md`, and `GEMINI.md` are identical generated adapters; `npm run context:check` fails on drift. See [AI context portability](./docs/explanation/ai-context-portability.md).
