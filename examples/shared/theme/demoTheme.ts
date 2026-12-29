import {
  applyDisplayTheme,
  resolveInitialTheme,
  toggleTheme,
  type SbcThemeMode,
} from '@openwebclient/ui-tokens/theme';

export { DEMO_OBSIDIAN_SHELL_CSS } from './demoObsidianShellCss.ts';
export { DEMO_LIGHT_THEME_STYLES } from './demoThemeStyles.ts';
export {
  DEMO_CINEMA_TOKEN_STYLES,
  applyDemoThemePreset,
  resolveInitialDemoThemePresetId,
  toggleDemoThemePolarity,
} from './demoThemePresets.ts';

/** Browser localStorage key persisting the user's selected Dark/Light demo theme. */
export const DEMO_THEME_STORAGE_KEY = 'bos-demo-theme';

/** Browser localStorage key persisting the user's selected 12-preset WCAG AA theme ID. */
export const DEMO_THEME_PRESET_STORAGE_KEY = 'bos-demo-theme-preset-v1';

/** Supported display color themes across all Build-Once-SPA-Platform live demos. */
export type DemoTheme = SbcThemeMode;

const SUN_ICON =
  '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';

const MOON_ICON =
  '<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';

/** Resolves the initial display theme from `<html data-theme>`, `localStorage`, or system preference via `@openwebclient/ui-tokens`. */
export const resolveInitialDemoTheme = (): DemoTheme => {
  if (typeof document !== 'undefined') {
    const attr = document.documentElement?.getAttribute('data-theme');
    if (attr === 'light' || attr === 'dark') return attr;
  }

  return resolveInitialTheme(DEMO_THEME_STORAGE_KEY);
};

/** Applies `data-theme` on `document.documentElement`, `--sbc-*` light tokens, and `localStorage` via `@openwebclient/ui-tokens`. */
export const applyDemoTheme = (theme: DemoTheme): DemoTheme => {
  return applyDisplayTheme(theme, DEMO_THEME_STORAGE_KEY);
};

/** Flips the active display theme between `'dark'` and `'light'` and persists the new selection via `@openwebclient/ui-tokens`. */
export const toggleDemoTheme = (): DemoTheme => {
  return toggleTheme(DEMO_THEME_STORAGE_KEY);
};

/** Returns the monochrome 1.75px-stroke SVG icon representing the theme action target (sun in dark, moon in light). */
export const getDemoThemeIcon = (theme: DemoTheme): string => {
  return theme === 'light' ? MOON_ICON : SUN_ICON;
};

/** Renders the accessible monochrome `#theme-toggle` button for demo topbars. */
export const renderDemoThemeToggleButton = (theme: DemoTheme = resolveInitialDemoTheme()): string => {
  const isLight = theme === 'light';
  const title = isLight ? 'Switch to Dark theme' : 'Switch to Light theme';

  return `<button type="button" class="theme-toggle-btn" id="theme-toggle" aria-label="Toggle light and dark theme" aria-pressed="${isLight}" title="${title}">${getDemoThemeIcon(theme)}</button>`;
};

/** Binds click handling on `#theme-toggle` inside `root` without tearing down the surrounding DOM. */
export const bindDemoThemeToggle = (
  root: ParentNode,
  onToggle?: (theme: DemoTheme) => void,
): () => void => {
  const btn = root.querySelector<HTMLButtonElement>('#theme-toggle');
  if (!btn) return () => {};

  const syncButton = (theme: DemoTheme): void => {
    const isLight = theme === 'light';
    btn.innerHTML = getDemoThemeIcon(theme);
    btn.setAttribute('aria-pressed', String(isLight));
    btn.setAttribute('title', isLight ? 'Switch to Dark theme' : 'Switch to Light theme');
  };

  const onClick = (): void => {
    const next = toggleDemoTheme();
    syncButton(next);
    onToggle?.(next);
  };

  syncButton(resolveInitialDemoTheme());
  btn.addEventListener('click', onClick);

  return () => {
    btn.removeEventListener('click', onClick);
  };
};

/** Mounts a demo stylesheet once into `document.head` so re-renders never tear down or re-parse CSS. */
export const ensureHeadStylesheet = (styleId: string, cssText: string): void => {
  if (typeof document === 'undefined' || !document.head) return;

  const existing = document.getElementById(styleId);
  if (existing) return;

  const styleEl = document.createElement('style');
  styleEl.id = styleId;
  styleEl.textContent = cssText;
  document.head.appendChild(styleEl);
};
