import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  compareSemver,
  extractFloorVersions,
  hasUpperBoundOperator,
  readManifestEngineInfo,
} from '../runtimeEngineRange.ts';

describe('runtimeEngineRange', () => {
  it('detects upper-bound operators without flagging >= floors', () => {
    for (const ok of ['>=22.18.0', '>=24', '>22.0.0']) assert.equal(hasUpperBoundOperator(ok), false);
    for (const bad of [
      '<23.0.0',
      '>=22.18.0 <23.0.0',
      '<=22.18.0',
      '^22.18.0',
      '~22.18.0',
      '22.x',
      '22.18.x',
    ]) {
      assert.equal(hasUpperBoundOperator(bad), true);
    }
  });

  it('extracts floor tuples and compares semver ordering accurately', () => {
    assert.deepEqual(extractFloorVersions('>=22.18.0'), [{ major: 22, minor: 18, patch: 0 }]);
    assert.deepEqual(extractFloorVersions('>=22.18.0 <23.0.0'), [{
      major: 22,
      minor: 18,
      patch: 0,
    }]);
    assert.deepEqual(extractFloorVersions('>=20.0.0 || >=22.18.0'), [{
      major: 20,
      minor: 0,
      patch: 0,
    }, {
      major: 22,
      minor: 18,
      patch: 0,
    }]);
    assert.equal(extractFloorVersions('*'), null);
    assert.equal(extractFloorVersions(''), null);
    assert.ok(compareSemver({
      major: 22,
      minor: 0,
      patch: 0,
    }, {
      major: 22,
      minor: 18,
      patch: 0,
    }) < 0);
    assert.equal(compareSemver({
      major: 22,
      minor: 18,
      patch: 0,
    }, {
      major: 22,
      minor: 18,
      patch: 0,
    }), 0);
    assert.ok(compareSemver({
      major: 24,
      minor: 0,
      patch: 0,
    }, {
      major: 22,
      minor: 18,
      patch: 0,
    }) > 0);
  });

  it('reads manifest engines and devEngines.runtime cleanly', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-v257-rng-'));
    try {
      const pkgPath = path.join(dir, 'package.json');
      fs.writeFileSync(pkgPath, JSON.stringify({
        name: '@o/demo',
        engines: { node: '>=22.18.0' },
        devEngines: { runtime: { name: 'node', version: '>=22.18.0' } },
      }));
      const info = readManifestEngineInfo(pkgPath);
      assert.deepEqual([info?.hasEngines, info?.nodeRange, info?.devRuntimeVersion], [true, '>=22.18.0', '>=22.18.0']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
