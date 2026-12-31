import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { runRfcLint } from '#lint/rfcLint.ts';
import { checkWorkspaceDepAndDirHygiene } from '../workspaceHygieneCheck.ts';

describe('checkWorkspaceDepAndDirHygiene', () => {
  it('flags ghost package dirs without package.json and undeclared workspace imports', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-hygiene-'));
    try {
      fs.mkdirSync(path.join(tmp, 'packages/ghost-pkg/dist'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'packages/ghost-pkg/README.md'), 'ghost\n');
      fs.mkdirSync(path.join(tmp, 'packages/core/src'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'packages/app-kit/src'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'packages/core/package.json'), JSON.stringify({ name: '@scope/core' }));
      fs.writeFileSync(path.join(tmp, 'packages/core/src/index.ts'), '/** Core value. */\nexport const x = 1;\n');
      fs.writeFileSync(path.join(tmp, 'packages/app-kit/package.json'), JSON.stringify({ name: '@scope/app-kit' }));
      fs.writeFileSync(path.join(tmp, 'packages/app-kit/src/store.ts'), "import { x } from '@scope/core';\n/** Store value. */\nexport { x };\n");

      const hits = checkWorkspaceDepAndDirHygiene(ts, tmp, new Set(['node_modules', 'dist']));
      assert.equal(hits.length, 2);
      assert.ok(hits.some((h) => h.includes('ghost package directory')));
      assert.ok(hits.some((h) => h.includes('undeclared workspace import "@scope/core"')));

      // Default warn mode succeeds with warnings; error ratchet fails
      const warnReport = await runRfcLint({ rootDir: tmp });
      assert.equal(warnReport.ok, true, warnReport.violations.join('\n'));
      assert.ok((warnReport.warnings?.length ?? 0) >= 2);

      const errReport = await runRfcLint({
        rootDir: tmp,
        invariants: {
          mode: 'error',
          noReflectAnyEscape: 'error',
          workspaceDepAndDirHygiene: 'error',
          noSynonymAliases: 'error',
          exhaustiveTypedRegistries: 'error',
          soundTypeGuards: 'error',
          lazyNonEntryRoutes: 'error',
          noStaticDeferredImport: 'error',
          eagerEntryRoutes: ['home'],
          allowedFiles: [],
          allowedGhostDirs: [],
        },
      });
      assert.equal(errReport.ok, false);
      assert.ok(errReport.violations.some((v) => v.includes('RFC-001-WORKSPACE-DEP-AND-DIR-HYGIENE')));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('passes when all packages have package.json and declare workspace dependencies', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-hygiene-ok-'));
    try {
      fs.mkdirSync(path.join(tmp, 'packages/core/src'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'packages/app-kit/src'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'packages/core/package.json'), JSON.stringify({ name: '@scope/core' }));
      fs.writeFileSync(
        path.join(tmp, 'packages/app-kit/package.json'),
        JSON.stringify({ name: '@scope/app-kit', dependencies: { '@scope/core': '1.0.0' } }),
      );
      fs.writeFileSync(path.join(tmp, 'packages/app-kit/src/store.ts'), "import { x } from '@scope/core';\nexport { x };\n");

      const hits = checkWorkspaceDepAndDirHygiene(ts, tmp, new Set(['node_modules', 'dist']));
      assert.deepEqual(hits, []);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
