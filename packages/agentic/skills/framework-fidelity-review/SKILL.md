---
name: framework-fidelity-review
description: >-
  Audits component fidelity across zero-framework Custom Elements, React/Vue
  adapters, and SSR shells to guarantee identical props, events, accessibility,
  and lifecycle teardown. Use when porting UI features or reviewing thin
  framework wrappers.
---

# Cross-Framework Fidelity Review

## 1. Contract Parity Invariants

1. **Thin adapter rule:** Framework wrappers (React/Vue) must delegate state, rendering, and accessibility directly to the underlying Custom Element or core controller without duplicating business logic.
2. **Attribute vs property alignment:** Mirror primitive attributes (`disabled`, `open`, `value`) cleanly and pass rich objects/arrays via typed DOM properties; normalize boolean attribute presence (`!== null`).
3. **Event fidelity:** Emit standard `CustomEvent` payloads (`bubbles: true, composed: true`) with documented detail interfaces and ensure wrappers map listeners without double-firing or leaking closures.

## 2. Lifecycle, SSR & Teardown Checks

- **SSR safety:** Importing component or adapter modules in Node must succeed with zero `HTMLElement`, `window`, or `document` ReferenceErrors.
- **Disconnect cleanup:** Verify `disconnectedCallback` / framework unmount hooks cancel pending timers, `ResizeObserver`/`IntersectionObserver` handles, and `AbortController` requests.
- **Visual & a11y parity:** Confirm ARIA roles, `tabIndex`, focus rings, and CSS custom property defaults match across standalone Web Component usage and framework-hosted routes.
