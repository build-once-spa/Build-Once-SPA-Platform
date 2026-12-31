import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { runRfcLint } from '../rfcLint.ts';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../../..');
const GOVERNANCE_SRC = path.join(REPO_ROOT, 'packages/governance/src');

describe('stage-2 self-hosting lint (Check_new(Source_new) = PASS)', () => {
  it('defines lint:stage2 in root package.json building contracts + governance before linting governance/src', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'package.json'), 'utf8')) as {
      scripts?: Record<string, string>;
    };
    const script = pkg.scripts?.['lint:stage2'] ?? '';
    assert.match(script, /@build-once-spa\/contracts/);
    assert.match(script, /@build-once-spa\/governance/);
    assert.match(script, /packages\/governance\/bin\/cli\.mjs\s+lint\s+--root\s+packages\/governance\/src/);
  });

  it('passes RFC-001 AST lint on packages/governance/src with zero violations', async () => {
    const report = await runRfcLint({ rootDir: GOVERNANCE_SRC });
    assert.equal(report.ok, true, `Expected 0 violations, got:\n${report.violations.join('\n')}`);
    assert.equal(report.violations.length, 0);
    assert.ok(report.filesScanned > 0);
  });
});
