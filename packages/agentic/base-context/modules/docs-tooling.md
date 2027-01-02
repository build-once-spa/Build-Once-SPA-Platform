---
description: Problem-first plain docs, quantitative framing, doc/PR budgets, context budgets, and tooling inventory
---

# docs-tooling

<!-- rule:RFC-005-ATOMIC-HYDRATION-AND-ROUTE-COMMIT -->
## RFC-005-ATOMIC-HYDRATION-AND-ROUTE-COMMIT (MUST) — Require zero-flash hydration readiness gates, atomic route commits, and non-collapsing view-host geometry
- **Why:** Painting unhydrated overlay Custom Elements in connectedCallback or flipping data-active-view/data-layout-variant before await import(...) resolves causes empty-overlay boot flashes, upward footer teleports, and high CLS.
- **Fix:** Default async overlays to hidden with :not(:defined) CSS and HydrationReadinessGate ('unhydrated' | 'hydrating' | 'ready' | 'dismissed'), commit route attributes + teardown synchronously inside applyView() after await, and reserve view-host min-block-size >= 50dvh or flex: 1.
- **Examples:** `examples/rfc-005.md#rfc-005-atomic-hydration-and-route-commit`

<!-- rule:RFC-005-BOUNDED-LIVE-STREAM-UI -->
## RFC-005-BOUNDED-LIVE-STREAM-UI (MUST) — Enforce bounded live-stream UI (<= 120 DOM nodes ring buffer, rAF coalescing, bounded LRU emote cache, queued AD_BREAK -> Offline | Raid handoff)
- **Why:** Unbounded chat DOM appends, per-message layout mutations, unbounded emote Map caches, and unqueued AD_BREAK -> Offline | Raid transitions cause OOM/jank and dropped terminal stream states.
- **Fix:** Use a <= 120-node ring buffer, batch DOM commits in a single requestAnimationFrame flush, evict emotes via a bounded LRU cache, and queue Offline/Raid transitions until AD_BREAK finishes or aborts.
- **Examples:** `examples/rfc-005.md#rfc-005-bounded-live-stream-ui`

<!-- rule:RFC-005-BOX-CONTAINMENT -->
## RFC-005-BOX-CONTAINMENT (MUST) — Element-Level Box-Containment & Zero-FOUC First-Paint Floor (Anti-Slop Gate) across Mobile, Tablet & Desktop Breakpoints
- **Why:** Viewport-only scrollWidth checks miss clipped badges, overflowing SVG diagram labels, escaping header pills, cards stuck invisible at opacity: 0 after filter or scroll-reveal transitions, and jarring white/Times-New-Roman Flash of Unstyled Content (FOUC) frames on cold loads.
- **Fix:** Add an automated element-level box-containment and Zero-FOUC first-paint sweep to headless E2E and post-deploy regression suites asserting 0 SVG text/rect overflows (< 4px margin), 0 HTML parent-box escapes (> +1px) or non-scrollable overflows, 0 cards stuck at opacity: 0 across 390px/768px/1280px/1440px, and render-blocking inline critical theme CSS + <head>-mounted stylesheets verified with JS blocked.
- **Examples:** `examples/rfc-005.md#rfc-005-box-containment`

<!-- rule:RFC-005-CONSTRUCTABLE-STYLES-AND-PATCHABLE-ELEMENTS -->
## RFC-005-CONSTRUCTABLE-STYLES-AND-PATCHABLE-ELEMENTS (MUST) — Require PatchableElement non-destructive updates, constructable stylesheets, and SBC_TOKEN_SCHEMA conformance
- **Why:** Destructive shadowRoot.innerHTML re-renders wipe focus, carets, and scroll positions, while unvalidated --sbc-* CSS variables silently break theming on typos.
- **Fix:** Extend PatchableElement (mountOnce + patchText/patchAttr), adopt cached constructable stylesheets via adoptSharedStyles(), and declare every --sbc-* variable in SBC_TOKEN_SCHEMA.
- **Examples:** `examples/rfc-005.md#rfc-005-constructable-styles-and-patchable-elements`

<!-- rule:RFC-005-DISPLAY-MATRIX -->
## RFC-005-DISPLAY-MATRIX (MUST) — Deterministic Container-Aware Display Matrix, Toggleable strictBinding Flag, Continuous 0->1 Scale & 10-Foot TV Mapping
- **Why:** One-shot boot checks and raw window.innerWidth branching break on live window/pane resizes, clip heroes on short screens, leave sub-48px targets on 10-foot TVs, and without a toggleable strictBinding flag and continuous 0->1 dogfooding scale lock QA/designers out of inspecting mid-breakpoint transitions.
- **Fix:** Route layout resolution through a pure (DeviceContext, ContainerDimensions, OverrideOptions?) -> ResolvedDisplayLayout Display Matrix backed by ResizeObserver + @container, expose the toggleable displayMatrix.strictBinding feature flag (default true) with discrete overrideMode and continuous 0->1 overrideScale (?layout / ?layoutScale), and reflect data-layout-strict and data-layout-override on the container.
- **Examples:** `examples/rfc-005.md#rfc-005-display-matrix`

<!-- rule:RFC-005-GUIDED-ACCESSIBILITY -->
## RFC-005-GUIDED-ACCESSIBILITY (SHOULD) — Universal Cognitive Accessibility & Interactive Guided-Discovery Standard (Middle-Schooler UI Floor + High-Schooler Docs Floor)
- **Why:** Author-centric UIs with acronym-only buttons, overloaded account menus, unguarded multi-field auth dumps, and notation-first docs cause 60-80% of cold walk-in visitors to bounce within 5-15 minutes before experiencing real system value, whereas layered cognitive scaffolding and single-action stepped flows deliver <30s time-to-first-aha without sacrificing formal depth for experts.
- **Fix:** Surface one clear above-the-fold starting CTA with everyday action verbs + optional technical subtitles, add <150ms visual cause-and-effect cues and a 1-click dismissible 3-5 step Interactive Guided Walkthrough quest bar that auto-checks on real interaction, project account menus strictly from session capabilities (omitting multi-profile switchers for single-user sessions), run multi-step connection/auth flows inside a centered dismissible aria-modal="true" dialog with strict forward gating that preserves input on failure, history-integrated Back <- navigation, and behavioral E2E checks, lead docs with everyday analogies + plain-English acronym definitions + worked numeric examples, use clickable Section N — Topic links, end docs with Where to Go Next footers, pair first-use formal logic/math terms with a 1-hop plain-language + code/system equivalent, and keep Lean 4/TLA+ formal-spec companions opt-in rather than blocking routine UI/product CI.
- **Examples:** `examples/rfc-005.md#rfc-005-guided-accessibility`

<!-- rule:RFC-005-LIVING-VISUAL-DOCS -->
## RFC-005-LIVING-VISUAL-DOCS (SHOULD) — Keep durable visual documentation living with owner/provenance metadata, event-first refresh triggers, and anti-Goodhart guardrails
- **Why:** Durable screenshots and diagrams age into shelfware while PR-time visual evidence only proves a point-in-time diff; stale portfolio/README visuals misrepresent the shipped product without an ownership, provenance, or refresh trigger.
- **Fix:** Record owner/source/last-verified provenance for applicable visuals, refresh event-first when represented UI/routes/architecture materially change with a modest backstop, mark stale or retire outdated assets, and avoid raw binary screenshot dumps.
- **Examples:** `examples/rfc-005.md#rfc-005-living-visual-docs`

<!-- rule:RFC-005-NO-INLINE-STYLES -->
## RFC-005-NO-INLINE-STYLES (SHOULD) — Forbid inline style attributes inside UI templates
- **Why:** Inline `style="..."` attributes bypass CSS cascade discipline, CSP hygiene, and shared layout classes.
- **Fix:** Replace inline `style=` attributes with semantic CSS classes defined in stylesheets.
- **Examples:** `examples/rfc-005.md#rfc-005-no-inline-styles`

<!-- rule:RFC-005-PLAYER-CONTROLS-INTEGRATED -->
## RFC-005-PLAYER-CONTROLS-INTEGRATED (SHOULD) — Media player integrated viewport HUD, fullscreen continuity, auto-hide caption glide & dual-mode keyboard/LRUD parity (Advisory)
- **Why:** Detached transport bars, missing fullscreen controls, hijacked text inputs, and broken LRUD focus break core video playback even when unit tests and TypeScript compilation pass.
- **Fix:** Mount the HUD and caption layer inside the shared fullscreen player stage container, bind Desktop shortcuts with input/IME guards alongside LRUD focus navigation, and verify with tagged headless E2E assertions.
- **Examples:** `examples/rfc-005.md#rfc-005-player-controls-integrated`

<!-- rule:RFC-005-PROD-LAUNCH-UX-FLOOR -->
## RFC-005-PROD-LAUNCH-UX-FLOOR (MUST) — Enforce the 4-dimension Production Launch UI/UX Quality Floor Matrix (NN/g Usability, 5 UI States, <=100ms/<=1s Responsiveness, WCAG 2.2 Ergonomics)
- **Why:** Shipping a production web surface with missing empty/error states, sub-24px tap targets, unreadable line widths, or sluggish >1s route transitions degrades usability and fails accessibility baselines.
- **Fix:** Define all 5 UI states (ideal, loading, empty, overflow, error), enforce >= 24x24px (44px mobile) targets, >= 16px body text, 50-75ch measure, and <= 100ms/<= 1s (CLS <= 0.05) responsiveness verified by static lint + launch-readiness E2E gate.
- **Examples:** `examples/rfc-005.md#rfc-005-prod-launch-ux-floor`

<!-- rule:RFC-005-PRODUCT-SPEC-CONTRACT -->
## RFC-005-PRODUCT-SPEC-CONTRACT (SHOULD) — Opt-In Thin Product Contract (spec/product-spec.json) bound to behavioral E2E tests (Advisory)
- **Why:** Code-level unit tests and linters miss end-to-end UX, layout, fullscreen, and input regressions, while heavyweight pixel-diff specs stifle legitimate visual iteration; a thin opt-in behavioral contract protects critical user journeys at near-zero maintenance cost.
- **Fix:** Maintain a lean 5-15 entry spec/product-spec.json in user-facing product repos with each blocking invariant bound to a real headless E2E test tag ([SPEC-*]), and skip entirely on non-UI library/CLI/IaC repos.
- **Examples:** `examples/rfc-005.md#rfc-005-product-spec-contract`

<!-- rule:RFC-005-SUBTITLE-DIAGNOSTICS -->
## RFC-005-SUBTITLE-DIAGNOSTICS (SHOULD) — Structured subtitle delivery, ordered fallback, and burn-in diagnostics (Advisory)
- **Why:** Silent subtitle failures and unguided bitmap/fallback errors hide real network, parser, extraction, and overlay bugs behind an ambiguous off-state while causing false-positive error noise when a title genuinely lacks subtitles.
- **Fix:** Emit typed loader states (source-unavailable | fetch-error | parse-error | render-error), model tracks with SubtitleTrackDeliveryDescriptor and SubtitleDiagnosticState (ok | fallback-active | bitmap-burnin-required | extraction-failed), reconcile updates via diffSubtitleTrackManifest with ordered .vtt -> .ass/.srt fallback, and expose actionable retry | transcode-burn-in diagnostics backed by unit and wire-stubbed E2E tests.
- **Examples:** `examples/rfc-005.md#rfc-005-subtitle-diagnostics`

<!-- rule:RFC-005-THEME-TOKENS -->
## RFC-005-THEME-TOKENS (SHOULD) — Enforce theme tokens instead of raw #hex color literals outside theme files
- **Why:** Hardcoded hex colors in component views/styles break light/dark theming and contrast guarantees.
- **Fix:** Replace raw `#hex` literals with CSS custom property tokens defined in theme/token modules.
- **Examples:** `examples/rfc-005.md#rfc-005-theme-tokens`

<!-- rule:RFC-005-TRANSITIVE-SURFACE-IMPACT-AND-VISUAL-PROOF -->
## RFC-005-TRANSITIVE-SURFACE-IMPACT-AND-VISUAL-PROOF (MUST) — Enforce transitive surface impact propagation, mapped regression execution, surface-matched visual evidence, and local working-tree check-changeset parity
- **Why:** PR #447 modified shared player/media modules while passing local pre-commit checks because check-changeset did not inspect working-tree diffs and downstream player surfaces were not transitively mapped to their regression suites or surface-matched visual evidence (PM-017).
- **Fix:** Run reverse workspace dependency-graph propagation from changed packages/modules to all affected UI/runtime surfaces, run every mapped regression suite before push/merge, attach hosted https:// Before & After visual evidence per impacted surface (or 0.00% pixel-diff proof / explicit human exemption label), and run build-once-gov check-changeset with staged/unstaged working-tree parity before commit.
- **Examples:** `examples/rfc-005.md#rfc-005-transitive-surface-impact-and-visual-proof`

<!-- rule:RFC-005-TYPED-UI-COPY-CATALOGS -->
## RFC-005-TYPED-UI-COPY-CATALOGS (SHOULD) — Organize UI copy into frozen *_LABEL_KEY enum objects (/*#__PURE__*/ Object.freeze({ ... } as const)), computed Readonly<Record<Key, string>> catalogs, and t?.(key) ?? DEFAULT_LABELS[key] lookups
- **Why:** Inline UI copy literals and bare `as const` string tuples block localization, lose frozen enum-object key identity, and resist static key auditing, while a single monolithic app-wide string dictionary defeats dead-code elimination on constrained Smart TV (Tizen/webOS) player bundles.
- **Fix:** Declare a per-domain frozen `*_LABEL_KEY` enum object (`/*#__PURE__*/ Object.freeze({ ... } as const)`) + computed `Readonly<Record<Key, string>>` `DEFAULT_LABELS` catalog (never raw `as const` string tuples), resolve via `t?.(key) ?? DEFAULT_LABELS[key]`, and keep catalogs split per domain so Smart TV bundles tree-shake unused copy.
- **Examples:** `examples/rfc-005.md#rfc-005-typed-ui-copy-catalogs`
