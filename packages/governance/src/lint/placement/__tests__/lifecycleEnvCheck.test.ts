import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_PLACEMENT_CONFIG } from '#config/defaults/lintDefaults.ts';
import { checkLifecycleBoundaries } from '../lifecycleEnvCheck.ts';

describe('checkLifecycleBoundaries', () => {
  it('flags node:*, test-runner, CDP, and build-tool imports in prod-runtime/browser-dom and DOM globals in isomorphic-pure', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-lifecycle-'));
    try {
      const uiDir = path.join(dir, 'packages/ui/src');
      const pureDir = path.join(dir, 'packages/pure/src');
      fs.mkdirSync(uiDir, { recursive: true });
      fs.mkdirSync(pureDir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'packages/ui/package.json'), JSON.stringify({ name: '@acme/ui' }));
      fs.writeFileSync(path.join(dir, 'packages/pure/package.json'), JSON.stringify({ name: '@acme/pure' }));

      const uiFile = path.join(uiDir, 'view.ts');
      fs.writeFileSync(uiFile, [
        "import fs from 'node:fs';",
        "import { describe } from 'vitest';",
        "import { chromium } from 'playwright';",
        "import { build } from 'esbuild';",
        'export const x = [fs, describe, chromium, build];',
      ].join('\n'));
      const pureFile = path.join(pureDir, 'calc.ts');
      fs.writeFileSync(pureFile, ['export const readTitle = (doc: { document: string }): string => doc.document;', 'export const bad = (el: HTMLElement): string => `${window.location.href}:${document.title}:${el.tagName}`;'].join('\n'));

      const policy = {
        ...DEFAULT_PLACEMENT_CONFIG,
        mode: 'enforce' as const,
        packages: { '@acme/ui': { lifecycle: 'prod-runtime' as const, environment: 'browser-dom' as const }, '@acme/pure': { lifecycle: 'prod-runtime' as const, environment: 'isomorphic-pure' as const } },
      };
      const res = checkLifecycleBoundaries(ts, dir, [uiFile, pureFile], policy);
      assert.equal(res.warnings.length, 0);
      assert.equal(res.violations.filter((v) => v.includes('packages/ui/src/view.ts')).length, 4);
      assert.ok(res.violations.some((v) => v.includes('browser DOM global "HTMLElement"')));
      assert.ok(res.violations.some((v) => v.includes('browser DOM global "window"')));
      assert.ok(res.violations.some((v) => v.includes('browser DOM global "document"')));
      assert.equal(res.violations.filter((v) => v.includes('calc.ts:1:')).length, 0);

      const warnRes = checkLifecycleBoundaries(ts, dir, [uiFile], { ...policy, mode: 'warn' });
      assert.equal(warnRes.violations.length, 0);
      assert.equal(warnRes.warnings.length, 4);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
