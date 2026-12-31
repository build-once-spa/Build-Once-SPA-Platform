import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkAtomicHydrationAndRouteCommit } from '../atomicHydrationCheck.ts';

const withTempDir = (fn: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-hydration-lint-'));
  try {
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

describe('checkAtomicHydrationAndRouteCommit', () => {
  it('flags premature route-attribute flips before await and passes post-await commits', () => {
    withTempDir((dir) => {
      const badFile = path.join(dir, 'src/shell/badRoute.ts');
      const goodFile = path.join(dir, 'src/shell/goodRoute.ts');
      fs.mkdirSync(path.dirname(badFile), { recursive: true });
      fs.writeFileSync(
        badFile,
        `export const renderRoute = async (host: HTMLElement) => {
          host.setAttribute('data-active-view', 'library');
          await Promise.resolve();
        };`,
      );
      fs.writeFileSync(
        goodFile,
        `export const renderRoute = async (host: HTMLElement) => {
          await Promise.resolve();
          host.setAttribute('data-active-view', 'library');
          host.setAttribute('data-layout-variant', 'wide');
        };`,
      );

      const res = checkAtomicHydrationAndRouteCommit(ts, dir, { mode: 'enforce' });
      assert.equal(res.warnings.length, 0);
      assert.equal(res.violations.length, 1);
      assert.match(res.violations[0] ?? '', /badRoute\.ts:2: premature route-attribute flip/);
    });
  });

  it('flags unguarded overlay hydration renders in connectedCallback and passes guarded ones', () => {
    withTempDir((dir) => {
      const file = path.join(dir, 'src/components/overlays.ts');
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(
        file,
        `export class BadTourOverlay extends HTMLElement {
          connectedCallback() { this.render(); }
          render() {
            if (this.shadowRoot) {
              this.shadowRoot.innerHTML = '<div></div>';
            }
          }
        }
        export class GoodTourOverlay extends HTMLElement {
          connectedCallback() { this.render(); }
          render() {
            if (this.hidden || !this.shadowRoot) return;
            this.shadowRoot.innerHTML = '<div></div>';
          }
        }`,
      );

      const res = checkAtomicHydrationAndRouteCommit(ts, dir, { mode: 'enforce' });
      assert.equal(res.violations.length, 1);
      assert.match(res.violations[0] ?? '', /BadTourOverlay\.render\(\)/);
    });
  });

  it('flags missing view-host min-height floor and missing :not(:defined) overlay hiding rules', () => {
    withTempDir((dir) => {
      const badCss = path.join(dir, 'src/styles/bad.css');
      const goodCss = path.join(dir, 'src/styles/good.css');
      fs.mkdirSync(path.dirname(badCss), { recursive: true });
      fs.writeFileSync(
        badCss,
        `.sbc-main { display: block; }\nsbc-tour-overlay { position: fixed; }`,
      );
      fs.writeFileSync(
        goodCss,
        `.sbc-main { display: block; min-block-size: 60vh; }\nsbc-tour-overlay:not(:defined) { display: none; }`,
      );

      const res = checkAtomicHydrationAndRouteCommit(ts, dir, { mode: 'enforce' });
      assert.equal(res.violations.length, 2);
      assert.ok(res.violations.some((v) => v.includes('min-height')));
      assert.ok(res.violations.some((v) => v.includes(':not(:defined)')));
    });
  });

  it('respects mode: off, warn, and enforce', () => {
    withTempDir((dir) => {
      const badCss = path.join(dir, 'shell.css');
      fs.writeFileSync(badCss, `.sbc-main { display: block; }`);

      const offRes = checkAtomicHydrationAndRouteCommit(ts, dir, { mode: 'off' });
      assert.equal(offRes.filesChecked, 0);
      assert.equal(offRes.warnings.length, 0);
      assert.equal(offRes.violations.length, 0);

      const warnRes = checkAtomicHydrationAndRouteCommit(ts, dir, { mode: 'warn' });
      assert.equal(warnRes.warnings.length, 1);
      assert.equal(warnRes.violations.length, 0);

      const enforceRes = checkAtomicHydrationAndRouteCommit(ts, dir, { mode: 'enforce' });
      assert.equal(enforceRes.warnings.length, 0);
      assert.equal(enforceRes.violations.length, 1);
    });
  });
});
