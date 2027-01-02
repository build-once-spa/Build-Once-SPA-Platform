import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  normalizeSemverRange,
  pickMajorityOrFirst,
  readPackageGovernanceInfo,
  readTargetRfcPins,
} from '../uniformLensParityHelpers.ts';

describe('uniformLensParityHelpers', () => {
  it('normalizes semver ranges and picks majority values deterministically', () => {
    assert.equal(normalizeSemverRange(' ^0.54.1 '), '0.54.1');
    assert.equal(normalizeSemverRange('~2.88.0'), '2.88.0');
    assert.equal(pickMajorityOrFirst([]), null);
    assert.equal(pickMajorityOrFirst(['v2.87', 'v2.88', 'v2.88']), 'v2.88');
  });

  it('reads self-version, dependency version, and RFC manifest pins safely', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-lens-helpers-'));
    try {
      fs.writeFileSync(
        path.join(dir, 'package.json'),
        JSON.stringify({ name: '@build-once-spa/governance', version: '0.54.1' }),
        'utf8',
      );
      fs.writeFileSync(path.join(dir, 'AGENTS.md'), '<!-- rfc-pin: manifest=v2.88 -->\n', 'utf8');

      const selfInfo = readPackageGovernanceInfo(dir, '@build-once-spa/governance');
      assert.equal(selfInfo.targetName, '@build-once-spa/governance');
      assert.equal(selfInfo.governanceVersion, '0.54.1');

      const pins = readTargetRfcPins(dir, ['AGENTS.md', 'GEMINI.md']);
      assert.deepEqual(pins, { 'AGENTS.md': 'v2.88' });
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
