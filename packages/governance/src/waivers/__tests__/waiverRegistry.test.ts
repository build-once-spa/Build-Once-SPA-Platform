import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { loadWaiverRegistry } from '#waivers/waiverRegistry.ts';

const makeTempDir = (): string => fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-waiver-reg-'));

describe('loadWaiverRegistry', () => {
  it('returns ok=true with exists=false when waivers file is absent', () => {
    const dir = makeTempDir();
    const res = loadWaiverRegistry({ rootDir: dir, now: new Date('2026-06-01T00:00:00Z') });
    assert.equal(res.ok, true);
    assert.equal(res.exists, false);
    assert.equal(res.telemetry.activeCount, 0);
  });

  it('validates active waivers and computes telemetry (nearestExpiry, owners)', () => {
    const dir = makeTempDir();
    fs.mkdirSync(path.join(dir, '.build-once'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, '.build-once/waivers.json'),
      JSON.stringify({
        waivers: [
          {
            ruleId: 'RFC-001-MODULARITY-CEILING',
            scope: 'packages/legacy/src/**',
            owner: '@alice',
            reason: 'Legacy parser split tracked in sprint 14',
            issueUrl: 'https://github.com/org/repo/issues/101',
            expiresAt: '2026-07-15T00:00:00Z',
          },
          {
            ruleId: 'no-any',
            scope: 'packages/legacy/src/adapter.ts',
            owner: '@bob',
            reason: 'Third-party untyped SDK shim',
            issueUrl: '#202',
            expiresAt: '2026-06-20T00:00:00Z',
          },
        ],
      }),
    );

    const res = loadWaiverRegistry({ rootDir: dir, now: new Date('2026-06-01T00:00:00Z') });
    assert.equal(res.ok, true);
    assert.equal(res.exists, true);
    assert.equal(res.activeWaivers.length, 2);
    assert.equal(res.telemetry.activeCount, 2);
    assert.equal(res.telemetry.nearestExpiry, '2026-06-20T00:00:00Z');
    assert.deepEqual(res.telemetry.owners, ['@alice', '@bob']);
  });

  it('fails closed on expired waivers, missing fields, placeholder owners, bad issueUrl, and maxDays ceiling', () => {
    const dir = makeTempDir();
    fs.mkdirSync(path.join(dir, '.build-once'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, '.build-once/waivers.json'),
      JSON.stringify({
        waivers: [
          {
            ruleId: 'no-any',
            scope: 'src/a.ts',
            owner: '@alice',
            reason: 'Expired entry',
            issueUrl: 'https://github.com/org/repo/issues/1',
            expiresAt: '2026-05-01T00:00:00Z',
          },
          {
            ruleId: 'no-non-null',
            scope: 'src/b.ts',
            owner: 'TBD',
            reason: '',
            issueUrl: 'not-a-valid-issue',
            expiresAt: '2027-12-31T00:00:00Z',
          },
        ],
      }),
    );

    const res = loadWaiverRegistry({
      rootDir: dir,
      now: new Date('2026-06-01T00:00:00Z'),
      maxDays: 90,
    });
    assert.equal(res.ok, false);
    assert.equal(res.expiredWaivers.length, 1);
    assert.ok(res.errors.some((e) => e.code === 'EXPIRED'));
    assert.ok(res.errors.some((e) => e.code === 'INVALID_OWNER'));
    assert.ok(res.errors.some((e) => e.code === 'MISSING_FIELD'));
    assert.ok(res.errors.some((e) => e.code === 'INVALID_ISSUE_URL'));
    assert.ok(res.errors.some((e) => e.code === 'EXCEEDS_MAX_DAYS'));
  });
});
