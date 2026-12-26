<div align="center">

# AGENTS.md — Build-Once SPA Platform

**AI agent operating contract for Layer 0 build-once runtime, Vite/Vue adapters, CDK edge hosting, deploy CLI, AST governance linter, and npm publisher.**

**Jump to:** &nbsp; [**🏠 README →**](./README.md) &nbsp;·&nbsp; [**🗺️ Codebase Tour →**](./CODEBASE_TOUR.md) &nbsp;·&nbsp; [**🎬 Demo →**](./DEMO.md) &nbsp;·&nbsp; [**🤝 Contributing →**](./CONTRIBUTING.md)

</div>

---

## Platform-specific guidance

Shared engineering, verification, security, and collaboration rules come from `packages/agentic/base-context` through `aiContext.extends`; keep only platform-specific deltas here.

- **Scope (`MUST`):** this repo owns the Layer 0 runtime base path, Vite/Vue adapters, AWS CDK S3/CloudFront previews, deploy CLI, AST governance linter, and npm publisher; keep shared contracts upstream in this repo and verify them before consumers.
- **Packaging (`MUST`/`SHOULD`):** keep static host stamping injectable per platform; publishable TypeScript packages include `"src"`, `.d.ts.map`, `.js.map`, `"@openclient/source"`, and `"repository.directory"`; keep governance CLIs self-contained in `@build-once-spa/deploy-cli` with zero `../` sibling-repo paths.
- **Platform verification (`MUST`):** run the commands below after your final edit before reporting completion; report real gaps instead of claiming unrun checks.

## Required Verification Before Completing Changes

```bash
npm run typecheck && npm run lint && npm run build && npm test && npm run test:cdk && npm run test:coverage:gate && npm run quality:check && npm run context:check
```

## Editing this file

This file is **generated**. Edit `.ai/core.md` (always-loaded, 16,384-byte budget) or `.ai/modules/*.md` (on-demand), then run `npm run context:sync`. Shared baseline text lives in `packages/agentic/base-context`; `AGENTS.md`, `CLAUDE.md`, and `GEMINI.md` are identical generated adapters; `npm run context:check` fails on drift. See [AI context portability](./docs/explanation/ai-context-portability.md).
