import type { ZeroFlashBootShellOptions } from './types.ts';

/**
 * Default CSS reveal delay (in milliseconds) before a boot shell becomes visible.
 * Prevents `"Loading..."` flashes on warm or fast hard reloads that hydrate under 180ms.
 */
export const DEFAULT_BOOT_SHELL_DELAY_MS = 180;

const MIN_BOOT_SHELL_DELAY_MS = 0;
const MAX_BOOT_SHELL_DELAY_MS = 10_000;
const DEFAULT_ACCENT_COLOR = '#38bdf8';

const SAFE_HEX_COLOR = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const SAFE_NAMED_COLOR = /^[a-zA-Z]{1,32}$/;
const SAFE_VAR_COLOR = /^var\(--[a-zA-Z0-9_-]{1,64}\)$/;
const SAFE_FN_COLOR = /^(?:rgba?|hsla?)\([0-9.,%\s/+-]{1,64}\)$/;

/** Clamps a boot shell delay in milliseconds to `[0, 10000]`, falling back to `180ms` for non-finite inputs. */
export const clampBootDelayMs = (delayMs?: number): number => {
  if (delayMs === undefined || !Number.isFinite(delayMs)) {
    return DEFAULT_BOOT_SHELL_DELAY_MS;
  }
  return Math.min(
    MAX_BOOT_SHELL_DELAY_MS,
    Math.max(MIN_BOOT_SHELL_DELAY_MS, Math.round(delayMs)),
  );
};

const escapeHtml = (raw: string): string => {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const sanitizeCssAccentColor = (raw?: string): string => {
  if (!raw) {
    return DEFAULT_ACCENT_COLOR;
  }

  const trimmed = raw.trim();

  if (
    SAFE_HEX_COLOR.test(trimmed) ||
    SAFE_NAMED_COLOR.test(trimmed) ||
    SAFE_VAR_COLOR.test(trimmed) ||
    SAFE_FN_COLOR.test(trimmed)
  ) {
    return trimmed;
  }

  return DEFAULT_ACCENT_COLOR;
};

/**
 * Generates pre-JS critical CSS for `[data-boot-shell]` that keeps the indicator
 * at `opacity: 0` across `[0, delayMs)`, reveals it via `@keyframes buildOnceBootReveal`,
 * honors `prefers-reduced-motion: reduce` by snapping cleanly at `delayMs` without motion,
 * and hides un-upgraded Web Components via `:not(:defined)`.
 */
export const buildBootShellStyleCss = (
  delayMs: number = DEFAULT_BOOT_SHELL_DELAY_MS,
): string => {
  const safeDelayMs = clampBootDelayMs(delayMs);
  return [
    ':not(:defined) { visibility: hidden; }',
    '@keyframes buildOnceBootReveal { from { opacity: 0; } to { opacity: 1; } }',
    '@keyframes buildOnceBootPulse { 0%, 100% { opacity: 0.45; transform: scale(0.92); } 50% { opacity: 1; transform: scale(1); } }',
    `[data-boot-shell] { opacity: 0; animation: buildOnceBootReveal 160ms ease-out; animation-delay: ${safeDelayMs}ms; animation-fill-mode: forwards; }`,
    '.build-once-boot-shell { display: inline-flex; align-items: center; gap: 0.65rem; padding: 0.6rem 1rem; border-radius: 999px; border: 1px solid rgba(148, 163, 184, 0.24); background: rgba(15, 23, 42, 0.65); color: inherit; font-weight: 500; }',
    'html[data-theme="light"] .build-once-boot-shell { background: rgba(241, 245, 249, 0.9); border-color: rgba(15, 23, 42, 0.14); }',
    `.build-once-boot-shell__dot { width: 8px; height: 8px; border-radius: 999px; background: var(--boot-shell-accent, ${DEFAULT_ACCENT_COLOR}); animation: buildOnceBootPulse 1.2s ease-in-out infinite; }`,
    `@media (prefers-reduced-motion: reduce) { [data-boot-shell] { animation-duration: 0.01ms; animation-delay: ${safeDelayMs}ms; animation-fill-mode: forwards; } .build-once-boot-shell__dot { animation: none; } }`,
  ].join('\n');
};

/**
 * Renders XSS-escaped HTML markup for a minimal branded boot indicator held at
 * `opacity: 0` until `delayMs` elapses, avoiding raw `0ms` `"Loading..."` flashes.
 */
export const renderZeroFlashBootShell = (
  options: ZeroFlashBootShellOptions,
): string => {
  const safeDelayMs = clampBootDelayMs(options.delayMs);
  const safeAccent = sanitizeCssAccentColor(options.accentColor);
  const safeLabel = escapeHtml(options.label.trim());
  return `<div class="build-once-boot-shell" data-boot-shell role="status" aria-live="polite" style="animation-delay:${safeDelayMs}ms;--boot-shell-accent:${safeAccent};"><span class="build-once-boot-shell__dot" aria-hidden="true"></span><span class="build-once-boot-shell__label">${safeLabel}</span></div>`;
};
