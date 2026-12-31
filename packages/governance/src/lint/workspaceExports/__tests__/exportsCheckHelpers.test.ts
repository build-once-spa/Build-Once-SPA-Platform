import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { toObjectMap } from '#lint/encapsulation/specifierHelpers.ts';
import {
  collectDeclaredDependencyRanges,
  collectModuleSpecifiers,
  matchesExportsMap,
  parsePackageSpecifier,
} from '../exportsCheckHelpers.ts';

describe('exportsCheckHelpers', () => {
  it('parses scoped and unscoped package specifiers into pkgName and subpath', () => {
    assert.deepEqual(parsePackageSpecifier('@build-once-spa/contracts/governance'), {
      pkgName: '@build-once-spa/contracts',
      subpath: './governance',
    });
    assert.deepEqual(parsePackageSpecifier('@build-once-spa/contracts'), {
      pkgName: '@build-once-spa/contracts',
      subpath: '.',
    });
    assert.deepEqual(parsePackageSpecifier('lodash/debounce'), {
      pkgName: 'lodash',
      subpath: './debounce',
    });
    assert.equal(parsePackageSpecifier('./local.ts'), null);
    assert.equal(parsePackageSpecifier('#lint/rfcLint.ts'), null);
    assert.equal(parsePackageSpecifier('node:fs'), null);
  });

  it('matches exact and wildcard exports map entries', () => {
    const expMap = toObjectMap({
      '.': { import: './dist/index.js' },
      './governance': { '@openclient/source': './src/governance/index.ts', import: './dist/governance/index.js' },
      './sub/*': { import: './dist/sub/*.js' },
    });
    assert.ok(expMap);
    assert.equal(matchesExportsMap(expMap, '.'), true);
    assert.equal(matchesExportsMap(expMap, './governance'), true);
    assert.equal(matchesExportsMap(expMap, './sub/alpha'), true);
    assert.equal(matchesExportsMap(expMap, './missing'), false);
  });

  it('collects static and dynamic specifiers and declared dependency ranges', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'exp-helpers-'));
    try {
      const file = path.join(tmp, 'sample.ts');
      fs.writeFileSync(
        file,
        [
          "import { x } from '@scope/contracts/governance';",
          "export { y } from '@scope/contracts/span';",
          "const load = () => import('@scope/contracts/loading');",
          'export { x, load };',
        ].join('\n'),
      );
      const specs = collectModuleSpecifiers(ts, file);
      assert.deepEqual(
        specs.map((s) => s.specifier),
        ['@scope/contracts/governance', '@scope/contracts/span', '@scope/contracts/loading'],
      );

      const pkgMap = toObjectMap({
        dependencies: { '@scope/contracts': '^0.3.0' },
        devDependencies: { '@scope/test-kit': '^0.1.0' },
      });
      assert.ok(pkgMap);
      const deps = collectDeclaredDependencyRanges(pkgMap);
      assert.equal(deps.get('@scope/contracts'), '^0.3.0');
      assert.equal(deps.get('@scope/test-kit'), '^0.1.0');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
