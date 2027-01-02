import {
  SBC_DESIGN_TOKENS,
  SBC_INTERACTIVE_CSS,
  SBC_MOTION_CSS,
  SBC_MOTION_KEYFRAMES_CSS,
  SBC_SURFACES_CSS,
} from '@openwebclient/ui-tokens';
import {
  applyTheme,
  getActiveTheme,
  getThemeCatalogEntry,
  loadThemePreset,
  resolveInitialTheme,
  type ThemeDefinition,
} from '@openwebclient/ui-tokens/theme';

const DEMO_THEME_STORAGE_KEY = 'bos-demo-theme';
const DEMO_THEME_PRESET_STORAGE_KEY = 'bos-demo-theme-preset-v1';

/** Default dark WCAG AA theme preset ID shared across demo shell and DevTools dock. */
export const DEFAULT_DEMO_THEME_PRESET_ID = 'midnight-cinema';

/** Shared cinema motion, surface, interactive, and DevTools dock styles for all demos. */
export const DEMO_CINEMA_TOKEN_STYLES = [
  SBC_DESIGN_TOKENS,
  SBC_INTERACTIVE_CSS,
  SBC_SURFACES_CSS,
  SBC_MOTION_CSS,
  SBC_MOTION_KEYFRAMES_CSS,
  `.demo-devtools-dock{position:fixed;inset-inline-end:1rem;bottom:1rem;z-index:300;display:flex;flex-direction:column;align-items:flex-end;gap:.5rem;pointer-events:none}.demo-devtools-dock>*{pointer-events:auto}`,
].join('\n');

/** Resolves the initial 12-preset WCAG AA theme ID from `localStorage` or `data-theme`. */
export const resolveInitialDemoThemePresetId = (): string => {
  try {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(DEMO_THEME_PRESET_STORAGE_KEY) : null;
    if (saved && getThemeCatalogEntry(saved)) return saved;
  } catch (err) {
    if (!err) return 'midnight-cinema';
  }

  return resolveInitialTheme(DEMO_THEME_STORAGE_KEY) === 'light' ? 'daylight-cinema' : 'midnight-cinema';
};

/** Lazily loads and applies any of the 12 WCAG AA theme presets from `@openwebclient/ui-tokens`. */
export const applyDemoThemePreset = async (presetId: string, persist = true): Promise<ThemeDefinition> => {
  const preset = await loadThemePreset(presetId);
  const resolvedId = preset.id ?? presetId;
  const polarity = preset.polarity ?? 'dark';
  const docEl = typeof document !== 'undefined' ? document.documentElement : null;

  applyTheme(preset, undefined, docEl);

  if (docEl) {
    docEl.setAttribute('data-theme', polarity);
    docEl.setAttribute('data-theme-preset', resolvedId);
    if (docEl.style) docEl.style.colorScheme = polarity;
  }

  if (persist) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(DEMO_THEME_PRESET_STORAGE_KEY, resolvedId);
        localStorage.setItem(DEMO_THEME_STORAGE_KEY, polarity);
      }
    } catch (err) {
      if (!err) return preset;
    }
  }

  return preset;
};

/** Toggles between the active preset's paired dark/light WCAG AA theme preset. */
export const toggleDemoThemePolarity = async (): Promise<ThemeDefinition> => {
  const active = getActiveTheme();
  const entry = getThemeCatalogEntry(active.id ?? DEFAULT_DEMO_THEME_PRESET_ID);
  const current = resolveInitialTheme(DEMO_THEME_STORAGE_KEY);
  const targetId = entry && entry.polarity === current
    ? entry.pairedId
    : current === 'light' ? DEFAULT_DEMO_THEME_PRESET_ID : 'daylight-cinema';

  return applyDemoThemePreset(targetId, true);
};
