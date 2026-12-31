import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_INVARIANTS_V262_CONFIG } from '#config/defaults/lintDefaults.ts';
import { runRfcLint } from '#lint/rfcLint.ts';
import { checkLazyNonEntryRoutes } from '../lazyNonEntryRoutesRule.ts';

const scanRouteFile = (
  code: string,
  relPath = 'src/app/router.ts',
  eagerEntryRoutes?: readonly string[],
) => {
  const sf = ts.createSourceFile(relPath, code, ts.ScriptTarget.Latest, true);
  return checkLazyNonEntryRoutes(ts, sf, relPath, false, eagerEntryRoutes);
};

describe('RFC-001-LAZY-NON-ENTRY-ROUTES (#626)', () => {
  it('allows eager entry route imports, type-only route imports, dynamic imports, and non-app files', () => {
    const validAppCode = `
      import { HomeView } from '../routes/home/HomeView.ts';
      import type { SettingsProps } from '../routes/settings/SettingsView.ts';
      import { type BillingState } from '../routes/billing/BillingView.ts';
      export const loadSettings = () => import('../routes/settings/SettingsView.ts');
      export { HomeView };
    `;
    const appRes = scanRouteFile(validAppCode, 'src/app/router.ts');
    assert.deepEqual(appRes.hits, []);
    assert.deepEqual(appRes.advisories, []);

    const customEager = scanRouteFile(`import { LoginView } from '../routes/login/LoginView.ts';`, 'src/app/boot.ts', ['home', 'login']);
    assert.deepEqual(customEager.hits, []);

    const nonApp = scanRouteFile(`import { SettingsView } from '../routes/settings/SettingsView.ts';`, 'src/features/nav.ts');
    assert.deepEqual(nonApp.hits, []);
  });

  it('flags static runtime imports of non-entry routes in src/app/', () => {
    const code = `
      import { HomeView } from '../routes/home/HomeView.ts';
      import { SettingsView } from '../routes/settings/SettingsView.ts';
      import '../routes/admin/init.ts';
      export { HomeView, SettingsView };
    `;
    const res = scanRouteFile(code, 'apps/web/src/app/boot.ts');
    assert.equal(res.hits.length, 2);
    assert.match(res.hits[0] ?? '', /static import of non-entry route "settings"/);
    assert.match(res.hits[1] ?? '', /static import of non-entry route "admin"/);
  });

  it('emits advisory when more than 6 dynamic loaders share one route barrel', () => {
    const loaders = Array.from({ length: 7 }, (_, i) => `export const load${i} = () => import('../routes/shared/index.ts');`).join('\n');
    const res = scanRouteFile(loaders, 'src/app/routes.ts');
    assert.deepEqual(res.hits, []);
    assert.equal(res.advisories.length, 1);
    assert.match(res.advisories[0] ?? '', /7 dynamic import\(\) loaders share route barrel/);
  });

  it('defaults to warn in runRfcLint and escalates static hits to error when configured', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lazy-routes-'));
    try {
      fs.mkdirSync(path.join(tmp, 'src/app'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'src/app/router.ts'),
        `import { SettingsView } from '../routes/settings/SettingsView.ts';\nexport const view = SettingsView;\n`,
      );

      const warnRes = await runRfcLint({ rootDir: tmp, invariants: { ...DEFAULT_INVARIANTS_V262_CONFIG } });
      assert.equal(warnRes.ok, true);
      assert.ok((warnRes.warnings ?? []).some((w) => w.includes('RFC-001-LAZY-NON-ENTRY-ROUTES')));

      const errRes = await runRfcLint({
        rootDir: tmp,
        invariants: { ...DEFAULT_INVARIANTS_V262_CONFIG, lazyNonEntryRoutes: 'error' },
      });
      assert.equal(errRes.ok, false);
      assert.ok(errRes.violations.some((v) => v.includes('RFC-001-LAZY-NON-ENTRY-ROUTES')));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
