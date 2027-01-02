import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkContractPackageManifest, discoverContractPackages } from '../contractPackageDiscovery.ts';

describe('contractPackageDiscovery', () => {
  it('auto-detects packages with sideEffects: false and data-types/contracts keywords', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-pkg-disc-'));
    try {
      fs.mkdirSync(path.join(root, 'packages', 'a'), { recursive: true });
      fs.mkdirSync(path.join(root, 'packages', 'b'), { recursive: true });
      fs.writeFileSync(path.join(root, 'packages', 'a', 'package.json'), JSON.stringify({
        name: '@oc/a',
        sideEffects: false,
        keywords: ['data-types'],
        exports: { '.': './src/index.ts' },
      }));
      fs.writeFileSync(path.join(root, 'packages', 'b', 'package.json'), JSON.stringify({
        name: '@oc/b',
        sideEffects: true,
        keywords: ['data-types'],
      }));
      const found = discoverContractPackages(root, []);
      assert.equal(found.length, 1);
      assert.equal(found[0]?.name, '@oc/a');
      const [first] = found;
      assert.ok(first);
      assert.deepEqual(checkContractPackageManifest(first), []);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
