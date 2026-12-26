---
name: modular-web-components
description: >-
  Guides decomposing and authoring zero-framework, strict-TypeScript Custom
  Elements (sbc-*) in shared-browser-client-components, wiring them into
  granular @openclient/* packages, workbench bundling, composer views, and
  jellyfin-web-parity OSS docs. Use when adding or refactoring UI components.
---

# Modular Zero-Framework Web Components Playbook

## 1. Taxonomy & Decomposition Rules (RFC-001)

Place every new Custom Element in its narrowest owning family (never create monolithic multi-responsibility components):
- `src/components/atoms/` (`@openclient/sbc-atoms`) — zero-domain micro-units (`sbc-badge`, `sbc-progress-bar`, `sbc-spinner`, `sbc-empty-state`, `sbc-qr-code`, `sbc-media-card`, `sbc-pagination-bar`, `sbc-confirm-dialog`).
- `src/components/primitives/` (`@openclient/sbc-primitives`) — interactive shell & Cold-Start UX primitives (`sbc-button`, `sbc-modal`, `sbc-side-nav`, `sbc-virtual-keyboard`, `sbc-notification-center`, `sbc-app-version`, `sbc-responsive-image`, `sbc-devtools-overlay`, `sbc-cold-start-banner`, `sbc-before-after-card`, `sbc-audit-trace-panel`).
- `src/components/discovery/` + `recycler/` (`@openclient/sbc-discovery`) — catalog rails, virtualization, search, details.
- `src/components/account/` (`@openclient/sbc-account`) — auth, pickers (`sbc-avatar-picker`, `sbc-backdrop-picker`), profile customization.
- `src/components/flows/` (`@openclient/sbc-flows`) — compliance gates, onboarding, paywall, settings router, end slate, error screen.
- `src/components/video-player/` (`@openclient/sbc-player`) — player shell + standalone overlays (`sbc-content-rating-bug`, `sbc-live-badge`, `sbc-skip-button`, `sbc-qos-hud`).
- `src/components/ecosystem/` (`@openclient/sbc-ecosystem`) — Live TV, countdown, SyncPlay, audio, downloads, cast, subtitles, admin.

Hard invariants:
- One exported class per file, `<= 150 LOC`, zero React/Vue, zero `navigator.userAgent` leaks, zero `: any` / `@ts-*`.
- RFC-001 §7.5 readability: concise intent-level JSDoc on every exported interface/object contract, fail-fast guards before allocations, and semantic blank lines separating logical phases.
- Legacy Smart TV & console safety: never assume legacy WebViews honor raw `{ once: true }` event options without explicit teardown/emulation; isolate multi-gamepad state per `gamepad.index` with deadzone and repeat gating (`createGamepadPoller`); use RTL-safe CSS logical properties (`inset-inline-start`/`end`, `border-inline-start`) and viewport-clamped floating overlays; log optional enrichment failures (`watch-history`, `skip-cues`) at `warn` (never `error`); verify Shadow-DOM WCAG accessibility with `a11yAudit.ts`.
- Extend `BaseElement` from `../domUtils.ts`, render inside `ensureShadowRoot(this)`, escape all dynamic strings with `escapeHtml()`, emit typed `CustomEvent`s via `emitComponentEvent()`.
- **Cinema-Grade UI Craft (`SHOULD` — RFC-001 §10.6 / §10.8):** Adapt navigation chrome by device target (translucent floating top bar on Desktop Web, collapsed `64px` rail expanding on D-pad focus on Smart TV, bottom bar + drawer on Mobile); full-bleed hero with optional muted autoplay/hover video preview (auto-disabled under `prefers-reduced-motion` and constrained TV capability profiles); neutral near-black default surfaces (`#0b0c10`) with one restrained brand accent, hairline `rgba(255,255,255,0.08)` inner rims, real crisp artwork over flat neon CSS gradients, monochrome `1.75px`-stroke SVGs (zero emojis in product chrome), progressive disclosure (DevTools/telemetry hidden behind `Shift+D`/menu), and `0.00 CLS` GPU-composited hover lift (`scale(1.05)`).

## 2. Wiring Checklist (Every New Component)

1. Export class & types from the family's `index.ts` barrel and `src/components/index.ts`.
2. Register the custom element tag in `src/components/registry.ts` (`COMPONENT_REGISTRY`).
3. Add unit tests using `src/components/__tests__/domTestHarness.mjs`:
   ```js
   const { el, root, dispatched } = mountComponent(SbcMyWidget, {
     attrs: { label: 'Demo' },
     props: { items: [...] },
   });
   ```
4. Update component count assertions in `tests/components.test.mjs`, `README.md`, and `docs/`.
5. If adding a new workbench `.ts` module under `workbench/`, note `scripts/build-workbench.mjs` automatically copies and rewrites all compiled `.js` files in `dist-workbench/workbench/`.
6. Run `node <workspace-verify-scripts>/audit_consumer_impact.ts --package <pkg> --symbols <Sym1,Sym2> --kind <defect|breaking|feature|refactor>` to classify all cross-repo Class A/B/C consumers before rollout, then run `bash <workspace-verify-scripts>/verify_workspace.sh shared` (verifies typecheck, build, Chromium Workbench smoke, `publish:plan`, Mermaid audit, and RFC-001).

## 3. `jellyfin-web`-Parity OSS Documentation Checklist

Keep both `shared-browser-client-components` and `best-media-software-system-ever` aligned with:
- Centered hero order in every doc (`<div align="center">`): `# Title` -> `**Subtitle**` -> Shields.io badge row (`License: MIT`, counts, coverage) -> bold **`Jump to:`** clickable knowledge-anchor links (`→` / `↗`) directly below the badge row (verified via `audit_doc_hero.py`).
- Root files: `README.md` (problem-first, prerequisites, supported targets matrix, clean Mermaid diagram with **zero HTML tags** like `<br/>`), `CODEBASE_TOUR.md`, `DEMO.md`, `CONTRIBUTING.md`, `SECURITY.md` (human-validated PoC policy), `CODE_OF_CONDUCT.md`.
- `docs/`: `architecture.md`, `directory-structure.md`, `testing-and-ci.md`, `localization.md`.
- `.github/ISSUE_TEMPLATE/`: `bug_report.md`, `feature_request.md` + `PULL_REQUEST_TEMPLATE.md`.
