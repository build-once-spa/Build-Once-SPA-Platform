import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { transformAppShellHtml } from '@build-once-spa/runtime-base-path';

const REPO_ROOT = path.resolve(import.meta.dirname, '../..');
const EXAMPLES_DIR = path.join(REPO_ROOT, 'examples');

const EXAMPLE_HTML_TARGETS = [
  {
    name: 'pnl-explorer',
    rootId: 'pnl-root',
    label: 'Global Financial PnL & Forecast Explorer',
    accentColor: '#10b981',
  },
  {
    name: 'bio-imaging',
    rootId: 'bio-root',
    label: 'WebGL Bio-Imaging & 2-Bit Genetic Codec Workbench',
    accentColor: '#38bdf8',
  },
  {
    name: 'clinical-portal',
    rootId: 'portal-root',
    label: 'Regulated Clinical & GovCloud Enclave Portal',
    accentColor: '#38d9f5',
  },
  {
    name: 'mission-console',
    rootId: 'mission-root',
    label: 'Air-Gapped Mission & FMV Telemetry Console',
    accentColor: '#38d9f5',
  },
] as const;

const RAW_BOOT_FLASH_RE = /<div[^>]*id="(?:pnl|bio|portal|mission|app)-root?"[^>]*>[^<]*(?:Loading|Booting)\b/i;
const RAW_APP_FLASH_RE = /<div[^>]*id="app"[^>]*>[^<]*(?:Loading|Booting)\b/i;
const CRITICAL_CSS_RE = /<style id="demo-critical-css">([\s\S]*?)<\/style>/;
const BOOT_SHELL_RULE_RE = /\[data-boot-shell\]\s*\{([^}]*)\}/;
const ANIMATION_DELAY_MS_RE = /animation-delay:\s*(\d+)ms/;
const SHORTHAND_DELAY_MS_RE = /animation:\s*buildOnceBootReveal\s+\d+ms[^;]*?\s(\d+)ms\b/;

/**
 * Verifies a built SPA `index.html` enforces the zero-flash delayed boot shell contract:
 * (a) no raw 0ms "Loading ..." / "Booting ..." text in the mount root and no early root opacity,
 * (b) [data-boot-shell] held at opacity: 0 with animation-delay >= 150ms (180ms default) + forwards fill,
 * (c) @media (prefers-reduced-motion: reduce) and :not(:defined) Web Component containment guards.
 */
export function assertZeroFlashBootHtml(html: string, name: string): void {
  assert.equal(
    RAW_BOOT_FLASH_RE.test(html) || RAW_APP_FLASH_RE.test(html),
    false,
    `${name}: must not render raw 0ms "Loading..." or "Booting..." text directly in mount root`,
  );

  assert.ok(
    /id="(?:pnl-root|bio-root|portal-root|mission-root|app)"[^>]*>[\s\S]*data-boot-shell\b/.test(html),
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

describe('Example SPAs Zero-Flash Boot Shell Contract (#421 / #427)', () => {
  for (const target of EXAMPLE_HTML_TARGETS) {
    it(`${target.name}: strips duplicated inline boot shell from source index.html and injects it via transformAppShellHtml + Vite build`, () => {
      const sourcePath = path.join(EXAMPLES_DIR, target.name, 'index.html');
      const sourceHtml = fs.readFileSync(sourcePath, 'utf8');

      assert.ok(
        sourceHtml.includes(`<div id="${target.rootId}"></div>`),
        `${target.name}: source index.html should have a clean empty #${target.rootId} mount root`,
      );
      assert.equal(
        sourceHtml.includes('data-boot-shell'),
        false,
        `${target.name}: source index.html must not duplicate inline data-boot-shell markup`,
      );
      assert.equal(
        sourceHtml.includes('<style id="demo-critical-css">'),
        false,
        `${target.name}: source index.html must not duplicate inline demo-critical-css`,
      );

      const transformed = transformAppShellHtml(sourceHtml, {
        mode: 'delayed',
        rootSelector: `#${target.rootId}`,
        label: target.label,
        delayMs: 180,
        accentColor: target.accentColor,
        styleId: 'demo-critical-css',
        themeStorageKey: 'bos-demo-theme',
      });
      assertZeroFlashBootHtml(transformed, `${target.name} (transformAppShellHtml)`);

      const distHtmlPath = path.join(EXAMPLES_DIR, target.name, 'dist', 'index.html');
      let builtHtml: string;
      if (fs.existsSync(distHtmlPath)) {
        builtHtml = fs.readFileSync(distHtmlPath, 'utf8');
      } else {
        const isolatedDist = fs.mkdtempSync(path.join(os.tmpdir(), `zero-flash-${target.name}-`));
        try {
          execFileSync(
            'npm',
            [
              'run',
              'build',
              '-w',
              `@build-once-spa/example-${target.name}`,
              '--',
              '--outDir',
              isolatedDist,
              '--bypass-lock',
            ],
            {
              cwd: REPO_ROOT,
              stdio: 'pipe',
            },
          );
          builtHtml = fs.readFileSync(path.join(isolatedDist, 'index.html'), 'utf8');
        } finally {
          fs.rmSync(isolatedDist, { recursive: true, force: true });
        }
      }
      assert.ok(builtHtml.includes(`id="${target.rootId}"`), `${target.name}: built dist must retain #${target.rootId}`);
      assertZeroFlashBootHtml(builtHtml, `${target.name} (built dist)`);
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
