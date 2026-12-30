---
description: Problem-first plain docs, quantitative framing, doc/PR budgets, context budgets, and tooling inventory
---

# docs-tooling

<!-- rule:RFC-005-BOX-CONTAINMENT -->
## RFC-005-BOX-CONTAINMENT (MUST) — Element-Level Box-Containment & Zero-FOUC First-Paint Floor (Anti-Slop Gate) across Mobile, Tablet & Desktop Breakpoints
- **Why:** Viewport-only scrollWidth checks miss clipped badges, overflowing SVG diagram labels, escaping header pills, cards stuck invisible at opacity: 0 after filter or scroll-reveal transitions, and jarring white/Times-New-Roman Flash of Unstyled Content (FOUC) frames on cold loads.
- **Fix:** Add an automated element-level box-containment and Zero-FOUC first-paint sweep to headless E2E and post-deploy regression suites asserting 0 SVG text/rect overflows (< 4px margin), 0 HTML parent-box escapes (> +1px) or non-scrollable overflows, 0 cards stuck at opacity: 0 across 390px/768px/1280px/1440px, and render-blocking inline critical theme CSS + <head>-mounted stylesheets verified with JS blocked.

<!-- rule:RFC-005-CONSTRUCTABLE-STYLES-AND-PATCHABLE-ELEMENTS -->
## RFC-005-CONSTRUCTABLE-STYLES-AND-PATCHABLE-ELEMENTS (MUST) — Require PatchableElement non-destructive updates, constructable stylesheets, and SBC_TOKEN_SCHEMA conformance
- **Why:** Destructive shadowRoot.innerHTML re-renders wipe focus, carets, and scroll positions, while unvalidated --sbc-* CSS variables silently break theming on typos.
- **Fix:** Extend PatchableElement (mountOnce + patchText/patchAttr), adopt cached constructable stylesheets via adoptSharedStyles(), and declare every --sbc-* variable in SBC_TOKEN_SCHEMA.

<!-- rule:RFC-005-DISPLAY-MATRIX -->
## RFC-005-DISPLAY-MATRIX (MUST) — Deterministic Container-Aware Display Matrix, Toggleable strictBinding Flag, Continuous 0->1 Scale & 10-Foot TV Mapping
- **Why:** One-shot boot checks and raw window.innerWidth branching break on live window/pane resizes, clip heroes on short screens, leave sub-48px targets on 10-foot TVs, and without a toggleable strictBinding flag and continuous 0->1 dogfooding scale lock QA/designers out of inspecting mid-breakpoint transitions.
- **Fix:** Route layout resolution through a pure (DeviceContext, ContainerDimensions, OverrideOptions?) -> ResolvedDisplayLayout Display Matrix backed by ResizeObserver + @container, expose the toggleable displayMatrix.strictBinding feature flag (default true) with discrete overrideMode and continuous 0->1 overrideScale (?layout / ?layoutScale), and reflect data-layout-strict and data-layout-override on the container.

<!-- rule:RFC-005-EFFECTIVELY-UI-DEPENDENCY-BUMPS -->
## RFC-005-EFFECTIVELY-UI-DEPENDENCY-BUMPS (MUST) — Require Before & After visual evidence for effectively UI-changing dependency bumps and shared-workflow surface changes
- **Why:** Composer PR #53 bumped shared-browser-client-components ^0.1.20 -> ^0.1.21 (ui-player 0.1.14, media-core 0.1.9, media-shaka 0.1.11) changing the live loading overlay and DVR scrub clamp with zero src diff; path-only uiGlobs in visualEvidenceCheck classified it as non-UI and green CI did not catch the missing screenshots (PM-010, recurring >= 2 with PM-003).
- **Fix:** Detect dependency manifest/lockfile diffs via governance visualEvidence.dependencyManifestGlobs + uiDependencyPatterns (and optional uiWorkflowGlobs), treat matched bumps as effectively UI-changing in evaluateVisualEvidence, and capture live Before/After screenshots on the preview/live origin with Before/After versions + commit SHAs in the PR body; fix shared tooling upstream.

<!-- rule:RFC-005-GUIDED-ACCESSIBILITY -->
## RFC-005-GUIDED-ACCESSIBILITY (SHOULD) — Universal Cognitive Accessibility & Interactive Guided-Discovery Standard (Middle-Schooler UI Floor + High-Schooler Docs Floor)
- **Why:** Author-centric UIs with acronym-only buttons and notation-first docs cause 60-80% of cold walk-in visitors to bounce within 5-15 minutes before experiencing real system value, whereas layered cognitive scaffolding delivers <30s time-to-first-aha without sacrificing formal depth for experts.
- **Fix:** Surface one clear above-the-fold starting CTA with everyday action verbs + optional technical subtitles, add <150ms visual cause-and-effect cues and a 1-click dismissible 3-5 step Interactive Guided Walkthrough quest bar that auto-checks on real interaction, lead docs with everyday analogies + plain-English acronym definitions + worked numeric examples, use clickable Section N — Topic links, and end docs with Where to Go Next footers.

<!-- rule:RFC-005-LIVING-VISUAL-DOCS -->
## RFC-005-LIVING-VISUAL-DOCS (SHOULD) — Keep durable visual documentation living with owner/provenance metadata, event-first refresh triggers, and anti-Goodhart guardrails
- **Why:** Durable screenshots and diagrams age into shelfware while PR-time visual evidence only proves a point-in-time diff; stale portfolio/README visuals misrepresent the shipped product without an ownership, provenance, or refresh trigger.
- **Fix:** Record owner/source/last-verified provenance for applicable visuals, refresh event-first when represented UI/routes/architecture materially change with a modest backstop, mark stale or retire outdated assets, and avoid raw binary screenshot dumps.

<!-- rule:RFC-005-NO-INLINE-STYLES -->
## RFC-005-NO-INLINE-STYLES (SHOULD) — Forbid inline style attributes inside UI templates
- **Why:** Inline `style="..."` attributes bypass CSS cascade discipline, CSP hygiene, and shared layout classes.
- **Fix:** Replace inline `style=` attributes with semantic CSS classes defined in stylesheets.

<!-- rule:RFC-005-PLAYER-CONTROLS-INTEGRATED -->
## RFC-005-PLAYER-CONTROLS-INTEGRATED (SHOULD) — Media player integrated viewport HUD, fullscreen continuity, auto-hide caption glide & dual-mode keyboard/LRUD parity (Advisory)
- **Why:** Detached transport bars, missing fullscreen controls, hijacked text inputs, and broken LRUD focus break core video playback even when unit tests and TypeScript compilation pass.
- **Fix:** Mount the HUD and caption layer inside the shared fullscreen player stage container, bind Desktop shortcuts with input/IME guards alongside LRUD focus navigation, and verify with tagged headless E2E assertions.

<!-- rule:RFC-005-PR-VISUAL-EVIDENCE -->
## RFC-005-PR-VISUAL-EVIDENCE (SHOULD) — Before & After Visual Evidence on Effectively-UI-Changing Pull Requests (Zero Git-History Bloat)
- **Why:** Code diffs alone cannot prove CSS spacing, header clipping, Dark/Light contrast, mobile overlap, or dependency-bumped player overlays/scrubbers; without effectively-UI-scoped Before/After visual evidence, reviewers waste 10-25 minutes checking out branches locally or approve broken visuals blindly, while committing raw review PNGs bloats Git history (PM-003, PM-010).
- **Fix:** For effectively UI-changing PRs—including UI/player dependency bumps such as shared-browser-client-components ^0.1.20 -> ^0.1.21—add '## Before & After Visual Evidence' with inline Before (main/live/previous version) and After (preview/branch/live) screenshots (Desktop + Mobile on layout/chrome changes), record Before/After package versions + commit SHAs, host PNGs via GitHub attachments/unlisted Gist (verify HTTP 200 image/png; never commit PNGs) or preview URL, or record a verified 'No visual change: <reason>' / human-applied chore:no-ui-visual-change label only when pixel-neutral.

<!-- rule:RFC-005-PRODUCT-SPEC-CONTRACT -->
## RFC-005-PRODUCT-SPEC-CONTRACT (SHOULD) — Opt-In Thin Product Contract (spec/product-spec.json) bound to behavioral E2E tests (Advisory)
- **Why:** Code-level unit tests and linters miss end-to-end UX, layout, fullscreen, and input regressions, while heavyweight pixel-diff specs stifle legitimate visual iteration; a thin opt-in behavioral contract protects critical user journeys at near-zero maintenance cost.
- **Fix:** Maintain a lean 5-15 entry spec/product-spec.json in user-facing product repos with each blocking invariant bound to a real headless E2E test tag ([SPEC-*]), and skip entirely on non-UI library/CLI/IaC repos.

<!-- rule:RFC-005-SUBTITLE-DIAGNOSTICS -->
## RFC-005-SUBTITLE-DIAGNOSTICS (SHOULD) — Structured 4-state subtitle and track failure diagnostics (Advisory)
- **Why:** Silent subtitle failures hide real network, parser, and overlay bugs behind an ambiguous off-state while causing false-positive error noise when a title genuinely lacks subtitles.
- **Fix:** Emit a typed 4-state diagnostic result (source-unavailable | fetch-error | parse-error | render-error) with appropriate log severity and user-facing status feedback, backed by wire-stubbed E2E tests.

<!-- rule:RFC-005-THEME-TOKENS -->
## RFC-005-THEME-TOKENS (SHOULD) — Enforce theme tokens instead of raw #hex color literals outside theme files
- **Why:** Hardcoded hex colors in component views/styles break light/dark theming and contrast guarantees.
- **Fix:** Replace raw `#hex` literals with CSS custom property tokens defined in theme/token modules.
