---
name: smart-tv-ux-and-focus
description: >-
  Guides 10-foot Smart TV UI ergonomics, deterministic D-pad/gamepad spatial
  focus management, overscan safe-zones, and constrained-device memory
  reclamation. Use when building or auditing TV/console navigation and media
  shells.
---

# Smart TV 10-Foot UX & Deterministic Focus

## 1. Spatial Navigation & Focus Invariants

1. **Zero focus traps or lost focus:** Always maintain a visible, high-contrast focus indicator (`>= 3px` ring or elevated card scale); restore focus to the invoking trigger when closing modals, drawers, or menus.
2. **Deterministic D-pad routing:** Implement explicit directional navigation across rails, side rails, and player controls; handle `Arrow*`, `Enter`, `Escape`/`Backspace` consistently without relying on hover-only states.
3. **Multi-gamepad isolation:** Poll gamepads keyed by `gamepad.index` with analog deadzone filtering and repeat-rate gating so idle controllers never hijack focus.

## 2. 10-Foot Ergonomics & Constrained Memory

- **Overscan & typography:** Respect `>= 5%` viewport safe-zone margins, readable `>= 18px` body / `>= 24px` headings at 10-foot distance, and concise single-row card metadata.
- **Off-screen reclamation:** Virtualize long rails, pause off-screen animations, release decoded image/video buffers on route exit, and disable heavy autoplay previews under `prefers-reduced-motion` or low-memory capability profiles.
- **Legacy WebView resilience:** Avoid CSS/JS features missing in Chromium 53–70 without polyfills and test end-to-end keyboard/D-pad traversal in headless browser checks.
