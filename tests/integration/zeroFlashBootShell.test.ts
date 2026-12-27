import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const EXAMPLES_DIR = path.resolve(import.meta.dirname, '../../examples');

const EXAMPLE_HTML_TARGETS = [
  { name: 'pnl-explorer', rootId: 'pnl-root' },
  { name: 'bio-imaging', rootId: 'bio-root' },
  { name: 'clinical-portal', rootId: 'portal-root' },
  { name: 'mission-console', rootId: 'mission-root' },
] as const;

const RAW_BOOT_FLASH_RE = /<div[^>]*id="(?:pnl|bio|portal|mission)-root"[^>]*>[^<]*(?:Loading|Booting)\b/i;
const CRITICAL_CSS_RE = /<style id="demo-critical-css">([\s\S]*?)<\/style>/;
const BOOT_SHELL_RULE_RE = /\[data-boot-shell\]\s*\{([^}]*)\}/;
const ANIMATION_DELAY_MS_RE = /animation-delay:\s*(\d+)ms/;
const SHORTHAND_DELAY_MS_RE = /animation:\s*buildOnceBootReveal\s+\d+ms[^;]*?\s(\d+)ms\b/;

/**
 * Verifies an example SPA `index.html` enforces the zero-flash delayed boot shell contract:
 * (a) no raw 0ms "Loading ..." / "Booting ..." text in the mount root and no early root opacity,
 * (b) [data-boot-shell] held at opacity: 0 with animation-delay >= 150ms (180ms default) + forwards fill,
 * (c) @media (prefers-reduced-motion: reduce) and :not(:defined) Web Component containment guards.
 */
export function assertZeroFlashBootHtml(html: string, name: string): void {
  assert.equal(
    RAW_BOOT_FLASH_RE.test(html),
    false,
    `${name}: must not render raw 0ms "Loading..." or "Booting..." text directly in mount root`,
  );

  assert.ok(
    /id="(?:pnl|bio|portal|mission)-root"[^>]*>[\s\S]*data-boot-shell\b/.test(html),
    `${name}: mount root must contain a [data-boot-shell] element`,
  );

  const cssMatch = CRITICAL_CSS_RE.exec(html);
  assert.ok(cssMatch && cssMatch[1], `${name}: missing <style id="demo-critical-css">`);
  const css = cssMatch[1];

  assert.equal(
    /:not\(\[data-layout-mode\]\)\s*\{[^}]*opacity:\s*0\.[1-9]/.test(css),
    false,
    `${name}: unmounted root must not force non-zero opacity at 0ms`,
  );

  assert.ok(css.includes(':not(:defined)'), `${name}: critical CSS must include :not(:defined) visibility containment`);
  assert.ok(css.includes('@keyframes buildOnceBootReveal'), `${name}: critical CSS must define @keyframes buildOnceBootReveal`);

  const ruleMatch = BOOT_SHELL_RULE_RE.exec(css);
  assert.ok(ruleMatch && ruleMatch[1], `${name}: critical CSS must style [data-boot-shell]`);
  const bootRule = ruleMatch[1];
  assert.ok(/opacity:\s*0\b/.test(bootRule), `${name}: [data-boot-shell] must start at opacity: 0`);
  assert.ok(
    /animation-fill-mode:\s*forwards\b/.test(bootRule) || /\bforwards\b/.test(bootRule),
    `${name}: [data-boot-shell] must use forwards animation fill mode`,
  );

  const delayMatch = ANIMATION_DELAY_MS_RE.exec(bootRule) ?? SHORTHAND_DELAY_MS_RE.exec(bootRule);
  assert.ok(delayMatch && delayMatch[1], `${name}: [data-boot-shell] must declare an explicit ms animation-delay`);
  const delayMs = Number.parseInt(delayMatch[1], 10);
  assert.ok(delayMs >= 150, `${name}: animation-delay must be >= 150ms (got ${delayMs}ms)`);

  assert.ok(
    /@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)/.test(css),
    `${name}: critical CSS must include @media (prefers-reduced-motion: reduce) guard`,
  );
}

describe('Example SPAs Zero-Flash Boot Shell Contract (#421)', () => {
  for (const target of EXAMPLE_HTML_TARGETS) {
    it(`${target.name}: enforces 180ms zero-flash delayed boot shell and reduced-motion guard`, () => {
      const htmlPath = path.join(EXAMPLES_DIR, target.name, 'index.html');
      const html = fs.readFileSync(htmlPath, 'utf8');
      assert.ok(html.includes(`id="${target.rootId}"`), `${target.name}: expected mount root #${target.rootId}`);
      assertZeroFlashBootHtml(html, target.name);
    });
  }

  it('rejects raw 0ms "Loading..." / "Booting..." and un-delayed main-style HTML markup', () => {
    const legacyMainHtml = `<!doctype html>
<html>
  <head>
    <style id="demo-critical-css">
      #pnl-root:not([data-layout-mode]) { min-height: 100vh; opacity: 0.85; }
    </style>
  </head>
  <body>
    <div id="pnl-root">Loading Global Financial PnL &amp; Forecast Explorer...</div>
  </body>
</html>`;

    assert.throws(() => assertZeroFlashBootHtml(legacyMainHtml, 'legacy-main-pnl'), /must not render raw 0ms/);

    const shortDelayHtml = `<!doctype html>
<html>
  <head>
    <style id="demo-critical-css">
      :not(:defined) { visibility: hidden; }
      @keyframes buildOnceBootReveal { from { opacity: 0; } to { opacity: 1; } }
      [data-boot-shell] { opacity: 0; animation-delay: 50ms; animation-fill-mode: forwards; }
      @media (prefers-reduced-motion: reduce) { [data-boot-shell] { animation-duration: 0.01ms; } }
    </style>
  </head>
  <body>
    <div id="pnl-root"><div data-boot-shell>PnL</div></div>
  </body>
</html>`;

    assert.throws(() => assertZeroFlashBootHtml(shortDelayHtml, 'short-delay-pnl'), /animation-delay must be >= 150ms/);
  });
});
