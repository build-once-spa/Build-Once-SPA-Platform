/**
 * Vendor-neutral CSS reset and RFC-005 accessibility foundation.
 * Uses generic `var(--bos-*, ...)` custom properties with dark-first defaults.
 */
export const BASE_RESET_CSS = `
*, *::before, *::after {
  box-sizing: border-box;
}

html, body {
  margin: 0;
  padding: 0;
  overflow-x: clip;
  text-size-adjust: 100%;
}

body {
  font-family: var(--bos-font-sans, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
  background: var(--bos-bg, #09090b);
  color: var(--bos-fg, #f4f4f5);
  line-height: var(--bos-line-height, 1.5);
  -webkit-font-smoothing: antialiased;
}

h1, h2, h3, h4, h5, h6 {
  text-wrap: balance;
}

p, li, figcaption {
  text-wrap: pretty;
}

img, picture, video, canvas, svg {
  display: block;
  max-width: 100%;
}

input, button, textarea, select {
  font: inherit;
}

:focus:not(:focus-visible) {
  outline: none;
}

:focus-visible {
  outline: 2px solid var(--bos-focus-ring, #38bdf8);
  outline-offset: 2px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.skip-link {
  position: fixed;
  top: -100%;
  left: 1rem;
  z-index: 9999;
  padding: 0.5rem 1rem;
  background: var(--bos-surface, #18181b);
  color: var(--bos-fg, #f4f4f5);
  border: 2px solid var(--bos-focus-ring, #38bdf8);
  border-radius: var(--bos-radius-sm, 0.375rem);
  text-decoration: none;
  font-weight: 600;
}

.skip-link:focus {
  top: 1rem;
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}

@media (forced-colors: active) {
  :focus-visible {
    outline: 2px solid Highlight;
  }

  .skip-link {
    border-color: Highlight;
  }
}
`.trim();
