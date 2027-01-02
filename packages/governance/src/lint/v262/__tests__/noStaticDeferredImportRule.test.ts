import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_INVARIANTS_V262_CONFIG } from '#config/defaults/lintDefaults.ts';
import { runRfcLint } from '#lint/rfcLint.ts';
import {
  NO_STATIC_DEFERRED_IMPORT_RULE,
  checkNoStaticDeferredImport,
} from '../noStaticDeferredImportRule.ts';
import { INVARIANT_RATCHET_MODE, isInvariantRatchetMode } from '@build-once-spa/contracts/governance';

const scanBootFile = (code: string, relPath: string, isTest = false): string[] => {
  const sf = ts.createSourceFile(relPath, code, ts.ScriptTarget.Latest, true);
  return checkNoStaticDeferredImport(ts, sf, relPath, isTest);
};

describe('RFC-001-LAZY-NON-ENTRY-ROUTES no-static-deferred-import (#667)', () => {
  it('flags static runtime imports of deferred/, integrations/, and *.lazy.ts from boot-tier paths', () => {
    const code = `
      import { initAnalytics } from './deferred/analytics.ts';
      import '../integrations/chromecast.ts';
      import { lazyModal } from '../features/settings.lazy.ts';
      export { initAnalytics, lazyModal };
    `;

    for (const relPath of [
      'src/main.ts',
      'src/index.ts',
      'src/bootstrap/boot.ts',
      'apps/web/src/main.tsx',
    ]) {
      const hits = scanBootFile(code, relPath);
      assert.equal(hits.length, 3, `expected 3 hits for ${relPath}`);
      assert.ok(hits.every((h) => h.includes('RFC-001-LAZY-NON-ENTRY-ROUTES') && h.includes('no-static-deferred-import')));
    }
  });

  it('allows dynamic await import(), type-only imports, non-boot files, and test files', () => {
    const dynamicAndTypeOnly = `
      import type { CastAdapter } from '../integrations/chromecast.ts';
      import { type DeferredOpts } from './deferred/analytics.ts';
      export const boot = async (): Promise<void> => {
        const analytics = await import('./deferred/analytics.ts');
        const cast = await import('../integrations/chromecast.ts');
        const modal = await import('../features/settings.lazy.ts');
        void analytics; void cast; void modal;
      };
      export type { CastAdapter, DeferredOpts };
    `;
    assert.deepEqual(scanBootFile(dynamicAndTypeOnly, 'src/main.ts'), []);
    assert.deepEqual(scanBootFile(dynamicAndTypeOnly, 'src/bootstrap/init.ts'), []);

    const staticInFeature = `
      import { initAnalytics } from '../deferred/analytics.ts';
      export { initAnalytics };
    `;
    assert.deepEqual(scanBootFile(staticInFeature, 'src/features/player/player.ts'), []);
    assert.deepEqual(scanBootFile(staticInFeature, 'src/main.ts', true), []);
  });

  it('defaults to warn in runRfcLint and escalates to error when configured', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'boot-tier-'));
    try {
      fs.mkdirSync(path.join(tmp, 'src/bootstrap'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'src/bootstrap/boot.ts'),
        `import { initCast } from '../integrations/cast.ts';\nexport const start = initCast;\n`,
      );

      const warnRes = await runRfcLint({ rootDir: tmp, invariants: { ...DEFAULT_INVARIANTS_V262_CONFIG } });
      assert.equal(warnRes.ok, true);
      assert.ok((warnRes.warnings ?? []).some((w) => w.includes('no-static-deferred-import')));

      const errRes = await runRfcLint({
        rootDir: tmp,
        invariants: { ...DEFAULT_INVARIANTS_V262_CONFIG, noStaticDeferredImport: INVARIANT_RATCHET_MODE.ERROR },
      });
      assert.equal(errRes.ok, false);
      assert.ok(errRes.violations.some((v) => v.includes('no-static-deferred-import')));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('freezes rule and ratchet-mode constants and validates isInvariantRatchetMode()', () => {
    assert.equal(Object.isFrozen(NO_STATIC_DEFERRED_IMPORT_RULE), true);
    assert.equal(Object.isFrozen(INVARIANT_RATCHET_MODE), true);
    assert.equal(isInvariantRatchetMode('off'), true);
    assert.equal(isInvariantRatchetMode('warn'), true);
    assert.equal(isInvariantRatchetMode('error'), true);
    assert.equal(isInvariantRatchetMode('audit'), false);
    assert.equal(isInvariantRatchetMode(undefined), false);
  });
});
