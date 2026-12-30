const serializeJsString = (value: string): string => {
  return JSON.stringify(value).replace(/</g, '\\u003c');
};

/**
 * Renders a deterministic FOUC-prevention inline `<script>` tag that resolves
 * `'light' | 'dark'` from `localStorage.getItem(storageKey)` or
 * `prefers-color-scheme: light` and sets `attr` (default `'data-theme'`) on `<html>`.
 */
export const renderThemeInitScript = (
  storageKey: string,
  attr = 'data-theme',
): string => {
  const keyJson = serializeJsString(storageKey);
  const attrJson = serializeJsString(attr);

  return `<script>(function(){try{var s=localStorage.getItem(${keyJson});var t=s==='light'||s==='dark'?s:window.matchMedia&&window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.setAttribute(${attrJson},t);}catch(_e){document.documentElement.setAttribute(${attrJson},'dark');}})();</script>`;
};
