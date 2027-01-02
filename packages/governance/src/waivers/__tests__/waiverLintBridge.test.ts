import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { applyWaiversToLintViolations } from '#waivers/waiverLintBridge.ts';

describe('applyWaiversToLintViolations', () => {
  it('suppresses matching AST violations and appends fail-closed errors for expired waivers', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-waiver-lint-'));
    fs.mkdirSync(path.join(dir, '.build-once'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, '.build-once/waivers.json'),
      JSON.stringify({
        waivers: [
          {
            ruleId: 'no-any',
            scope: 'src/legacy/**',
            owner: '@alice',
            reason: 'Legacy adapter',
            issueUrl: '#44',
            expiresAt: '2026-07-01T00:00:00Z',
          },
        ],
      }),
    );

    const violations = [
      'src/legacy/a.ts:4: explicit any keyword is forbidden',
      'src/core/b.ts:8: explicit any keyword is forbidden',
    ];

    const active = applyWaiversToLintViolations({
      rootDir: dir,
      violations,
      now: new Date('2026-06-01T00:00:00Z'),
    });
    assert.equal(active.violations.length, 1);
    assert.match(active.violations[0] ?? '', /src\/core\/b\.ts/);
    assert.equal(active.waiverTelemetry?.suppressedCount, 1);

    const expired = applyWaiversToLintViolations({
      rootDir: dir,
      violations,
      now: new Date('2026-08-01T00:00:00Z'),
    });
    assert.ok(expired.violations.some((v) => v.includes('[EXPIRED]')));
  });
});
