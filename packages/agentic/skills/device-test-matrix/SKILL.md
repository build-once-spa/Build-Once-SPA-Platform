---
name: device-test-matrix
description: >-
  Defines a deterministic multi-device and browser compatibility test matrix
  spanning evergreen desktop, mobile touch, and legacy ES2017/file:// Smart TV
  WebViews. Use when validating cross-device rendering, input, or bundle targets.
---

# Cross-Device & Browser Test Matrix

## 1. Target Tiers & Constraints

| Tier | Representative Engines | Critical Constraints |
| :--- | :--- | :--- |
| **Desktop Evergreen** | Chromium, Firefox, Safari (latest 2) | Zero console errors, `0px` horizontal overflow, keyboard focus & hover parity |
| **Mobile Touch** | iOS WebKit, Android Chrome | `>= 44px` tap targets, safe-area insets, RTL layout mirroring, viewport resize stability |
| **Legacy Smart TV / Packaged** | Chromium 53–70, Tizen/webOS WebViews, `file://` | ES2017 downlevel bundle, no `{ once: true }` reliance, explicit `Error.cause`, memory reclamation |

## 2. Matrix Verification Workflow

1. **Capability-driven branching:** Read normalized capabilities from `platform/` rather than sniffing `navigator.userAgent` inside UI components.
2. **Automated headless sweep:** Run viewport matrix assertions (`1920x1080`, `1280x720`, `390x844`) plus `prefers-reduced-motion` and RTL (`dir="rtl"`) checks in headless Chromium.
3. **Packaged & legacy bundle gate:** Build both modern ESM and legacy ES2017 outputs, verifying zero syntax errors or unhandled rejections under strict CSP and `file://` path rules.
4. **Evidence on UI changes:** Capture before/after screenshots across every modified route/surface before requesting review.
