---
name: strict-ts-migration
description: >-
  Guides converting JavaScript projects and monorepos to maximum-strict TypeScript
  with zero escape hatches while preserving Node native type-stripping, browser
  ESM output, Web Component SSR safety, and RFC-001 modularity. Use when migrating
  a repo to TypeScript, hardening tsconfig, or fixing strict typecheck failures.
---

# Strict TypeScript Migration & Verification

## 1. Required `tsconfig.json` Strictness Baseline

Every TypeScript project must enable all of the following compiler flags:

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitReturns": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "useUnknownInCatchVariables": true,
    "isolatedModules": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "rewriteRelativeImportExtensions": true
  }
}
```

**Zero escape hatches**: never use `: any`, `as any`, `<any>`, `@ts-ignore`, `@ts-expect-error`, or `@ts-nocheck`. Use `unknown` + type guards, generics, or narrow discriminated unions instead.

## 2. Runtime & Emit Strategy

Choose the right pattern per package type:
- **Node CLI tools (`tools/*.ts`)**: Node `>= 22.18` executes `.ts` directly via type-stripping. Place `{"type": "module"}` in `tools/package.json` to avoid `MODULE_TYPELESS_PACKAGE_JSON` warnings, add `tools/tsconfig.json` with `"noEmit": true` and `"allowImportingTsExtensions": true`, and keep thin `.mjs` shims only when external repos import a legacy `.mjs` path.
- **Browser-shipped libraries (`src/**/*.ts`)**: Compile with `tsc` to `dist-lib/` (`rootDir: "src"`, `outDir: "dist-lib"`, `declaration: true`). Use `.ts` extensions in relative imports (`rewriteRelativeImportExtensions: true` rewrites them to `.js` in `dist-lib/`).
- **`package.json` exports**: Point `main`, `types`, and every subpath in `exports` to `./dist-lib/...` with explicit `types` before `import`. Add `dist-lib/` (and `dist-workbench/` if present) to `.gitignore`.
- **Release composers / bundles**: Copy compiled `dist-lib/` output (never raw `.ts` source) into browser release directories and `vendor/` importmap targets. Always build upstream libraries (`npm run build:lib`) before testing downstream consumers.

## 3. Recurring Patterns (Web Components & Event-Driven JS)

- **SSR-safe `HTMLElement` base**:
  ```ts
  export const BaseElement = (
    typeof HTMLElement !== 'undefined' ? HTMLElement : class {}
  ) as unknown as { new (): HTMLElement };
  ```
- **Typed custom events**:
  ```ts
  export function emitComponentEvent<T extends Record<string, unknown>>(
    host: EventTarget,
    name: string,
    detail: T,
  ): void
  ```
- **Domain type files (`RFC-001 §7.1`)**: Follow the conditional ladder per feature/layer directory (retiring ad-hoc `*Types.ts` filenames): keep trivial/file-local types inline (no boilerplate empty `types.ts`); place shared/exported contracts (`<= 150 LOC`) in `<folder>/types.ts` re-exported from `<folder>/index.ts` (e.g., `core/types.ts`, `platform/types.ts`, `state/types.ts`); promote `> 150 LOC` contracts to `<folder>/types/<domain>.ts` + `<folder>/types/index.ts` and delete `<folder>/types.ts` (never keep both). Keep `types.ts` / `types/*.ts` strictly leaf-only (`type`, `interface`, `import type` only — zero runtime code).
- **Unknown catch blocks & zero empty catches**: Narrow errors with `error instanceof Error ? error.message : String(error)`; never write silent empty `catch {}` blocks in production code (RFC-001 §8.2).
- **ES2017-safe `Error` subclass `cause`**: Declare `readonly cause?: unknown;` and assign `if (cause !== undefined) this.cause = cause;` explicitly after `super(message)` rather than relying solely on ES2022 `super(message, { cause })`, which legacy Smart TV WebViews silently drop (RFC-001 §6.5 / RFC-003 §2.6).
- **Toolchain pinning**: Keep a root `.nvmrc` aligned with `package.json` `"engines"` so `package-lock.json` stays deterministic across machines and CI (RFC-002 §2.4).
- **Indexed access safety**: Because `noUncheckedIndexedAccess` is enabled, guard array/record lookups (`const first = items[0]; if (!first) return;`).
- **Frozen heterogeneous arrays (`Object.freeze`)**: Type the array variable first (`const RAW: ReadonlyArray<MySpec> = [...]; export const SPECS = Object.freeze(RAW);`) rather than passing mixed-shape literals directly into `Object.freeze([...])` (prevents spurious optional `undefined` property inference).
- **Wildcard EventBus listeners (`ev: unknown`)**: Narrow wildcard listener payloads with `const obj = ev && typeof ev === 'object' ? (ev as { type?: string }) : null;` before reading `.type`.
- **Node `domTestHarness.mjs` signature**: Pass attributes/properties via `mountComponent(Ctor, { attrs: {...}, props: {...} })` and inspect `{ el, root, dispatched }` (not `.events`).

## 4. Migration Order & Verification Gate

1. Harden or create `tsconfig.json` + update `package.json` (`typecheck`, `build:lib`, `build`, `test` builds before running).
2. Migrate bottom-up by dependency layer: `core` -> `platform` -> `backend` -> `media` -> `components` -> `workbench` / `composer`.
3. Delete converted `.js` source files immediately so no stale sibling files remain.
4. Update integration tests and modularity checks to scan `.ts` and import compiled `dist-lib/` (or `.ts` under Node type-stripping).
5. Run the full gate and verify **zero** errors/findings:
   - `npm run typecheck`
   - `npm run build`
   - `npm run quality:check`
   - `npm test` (including headless Chromium smoke tests if present)
   - `python3 <installed-skills-dir>/rfc-001-audit/scripts/audit_rfc.py <repo>`
