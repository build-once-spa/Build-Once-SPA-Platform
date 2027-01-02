import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchGovernanceCli } from '#cli/core/router.ts';

describe('polyglot CLI ingestion (--sarif, --coverage, --linter)', () => {
  it('evaluates coverage-gate --coverage for lcov and fails when below thresholds', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-poly-cli-cov-'));
    try {
      fs.writeFileSync(path.join(dir, 'lcov.info'), 'SF:src/main.go\nLF:10\nLH:9\nBRF:4\nBRH:4\nend_of_record\n');
      const passRes = await dispatchGovernanceCli(
        [
          'coverage-gate',
          '--root',
          dir,
          '--coverage',
          'lcov:lcov.info',
          '--min-lines',
          '80',
          '--min-branches',
          '75',
          '--compact',
        ],
        { cwd: dir },
      );
      assert.equal(passRes.ok, true);
      assert.match(passRes.rawText ?? '', /^PASS coverage-gate: lines=90\.0% branches=100\.0%/);

      const failRes = await dispatchGovernanceCli(
        [
          'coverage-gate',
          '--root',
          dir,
          '--coverage',
          'lcov:lcov.info',
          '--min-lines',
          '95',
          '--compact',
        ],
        { cwd: dir },
      );
      assert.equal(failRes.ok, false);
      assert.equal(failRes.statusCode, 422);
      assert.match(failRes.rawText ?? '', /lines 90% < 95%/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('wires --sarif, --coverage, and --linter into rfc-score CLI and config auto-detection', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-poly-cli-rfc-'));
    try {
      fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({
        schemaVersion: '1.0',
        version: 'v2.49',
        name: 'test-manifest',
        defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
        rules: [],
      }));
      fs.writeFileSync(path.join(dir, 'gosec.sarif'), JSON.stringify({
        runs: [{
          tool: { driver: { name: 'gosec' } }, results: [{
            ruleId: 'G101',
            level: 'error',
            message: { text: 'Hardcoded secret' },
          }]
        }],
      }));
      fs.writeFileSync(path.join(dir, 'vet.txt'), './cmd/main.go:10:2: unreachable code\n');
      fs.writeFileSync(path.join(dir, 'jacoco.xml'), '<report name="svc"><counter type="LINE" missed="5" covered="45"/><counter type="BRANCH" missed="1" covered="9"/></report>');
      fs.writeFileSync(path.join(dir, 'build-once-spa.config.json'), JSON.stringify({
        rfcScore: {
          sarifIn: ['gosec.sarif'],
          lintersIn: ['go-vet:vet.txt'],
          coverageIn: ['jacoco:jacoco.xml'],
        },
      }));

      const res = await dispatchGovernanceCli(
        [
          'rfc-score',
          '--root',
          dir,
          '--rfc-source',
          'manifest.json',
          '--all',
          '--compact',
        ],
        { cwd: dir },
      );
      assert.equal(res.ok, false);
      assert.equal(res.statusCode, 422);
      assert.match(res.rawText ?? '', /gosec:G101/);
      assert.match(res.rawText ?? '', /go-vet:vet/);

      const explicitRes = await dispatchGovernanceCli(
        [
          'rfc-score',
          '--root',
          dir,
          '--rfc-source',
          'manifest.json',
          '--all',
          '--sarif',
          'gosec.sarif',
          '--coverage',
          'jacoco:jacoco.xml',
          '--linter',
          'go-vet:vet.txt',
          '--warn-only',
          '--compact',
        ],
        { cwd: dir },
      );
      assert.equal(explicitRes.ok, true);
      assert.match(explicitRes.rawText ?? '', /^PASS rfc-score:/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
