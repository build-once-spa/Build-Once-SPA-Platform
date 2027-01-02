import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkClosedWorldEnums } from '../closedWorldEnumsCheck.ts';

const withTempMonorepo = (files: Record<string, string>, fn: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-cross-pkg-seam-'));
  try {
    for (const [rel, content] of Object.entries(files)) {
      const abs = path.join(dir, rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, content, 'utf8');
    }
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

describe('checkCrossPackageSeamDuplicates', () => {
  it('flags 1+1 duplicate frozen enum-objects across distinct packages', () => {
    withTempMonorepo(
      {
        'packages/alpha/package.json': JSON.stringify({ name: '@oc/alpha' }),
        'packages/alpha/src/modes.ts': `export const ALPHA_MODE = Object.freeze({ IN_BAND: 'in-band', SIDECAR: 'sidecar' } as const);`,
        'packages/beta/package.json': JSON.stringify({ name: '@oc/beta' }),
        'packages/beta/src/modes.ts': `export const BETA_MODE = Object.freeze({ SIDECAR: 'sidecar', IN_BAND: 'in-band' } as const);`,
      },
      (dir) => {
        const res = checkClosedWorldEnums(ts, dir, { mode: 'error' });
        assert.equal(res.violations.length, 1);
        assert.match(res.violations[0] ?? '', /Cross-package duplicate closed-world enum-object "BETA_MODE"/);
        assert.match(res.violations[0] ?? '', /packages\/alpha\/src\/modes\.ts/);
      },
    );
  });

  it('flags cross-package union vs const-array seam duplicates', () => {
    withTempMonorepo(
      {
        'packages/contracts/package.json': JSON.stringify({ name: '@oc/contracts' }),
        'packages/contracts/src/tier.ts': `export type DeliveryTier = 'agentic' | 'dev-qa' | 'live-prod';`,
        'packages/cli/package.json': JSON.stringify({ name: '@oc/cli' }),
        'packages/cli/src/tiers.ts': `export const VALID_TIERS = ['agentic', 'dev-qa', 'live-prod'] as const;`,
      },
      (dir) => {
        const res = checkClosedWorldEnums(ts, dir, { mode: 'error' });
        assert.equal(res.violations.length, 1);
        assert.match(res.violations[0] ?? '', /Cross-package duplicate closed-world const-array "VALID_TIERS"/);
      },
    );
  });

  it('does not flag same-package definitions, re-exports, or standard exempt tokens', () => {
    withTempMonorepo(
      {
        'packages/alpha/package.json': JSON.stringify({ name: '@oc/alpha' }),
        'packages/alpha/src/modes.ts': `
          export const ALPHA_MODE = Object.freeze({ IN_BAND: 'in-band', SIDECAR: 'sidecar' } as const);
          export type AlphaMode = (typeof ALPHA_MODE)[keyof typeof ALPHA_MODE];
        `,
        'packages/alpha/src/http.ts': `export type HttpMethod = 'GET' | 'POST';`,
        'packages/beta/package.json': JSON.stringify({ name: '@oc/beta' }),
        'packages/beta/src/reexport.ts': `export { ALPHA_MODE, type AlphaMode } from '@oc/alpha';`,
        'packages/beta/src/http.ts': `export type Method = 'GET' | 'POST';`,
      },
      (dir) => {
        const res = checkClosedWorldEnums(ts, dir, { mode: 'error' });
        assert.equal(res.violations.length, 0);
        assert.equal(res.warnings.length, 0);
      },
    );
  });
});
