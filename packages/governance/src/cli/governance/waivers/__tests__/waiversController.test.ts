import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchGovernanceCli } from '#cli/core/router.ts';

describe('build-once-gov waivers controller', () => {
  it('supports waivers list and waivers audit (passing on active, failing 422 on expired)', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-waiver-cli-'));
    fs.mkdirSync(path.join(dir, '.build-once'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, '.build-once/waivers.json'),
      JSON.stringify({
        waivers: [
          {
            ruleId: 'no-any',
            scope: 'src/legacy/**',
            owner: '@alice',
            reason: 'Tracked migration',
            issueUrl: 'https://github.com/org/repo/issues/99',
            expiresAt: '2026-07-01T00:00:00Z',
          },
        ],
      }),
    );

    const passAudit = await dispatchGovernanceCli([
      'waivers',
      'audit',
      '--root',
      dir,
      '--compact',
    ], {
      serviceOverrides: { now: () => new Date('2026-06-01T00:00:00Z') },
    });
    assert.equal(passAudit.ok, true);
    assert.equal(passAudit.statusCode, 200);
    assert.match(passAudit.rawText ?? '', /PASS waivers: active=1/);

    const failAudit = await dispatchGovernanceCli([
      'waivers',
      'audit',
      '--root',
      dir,
      '--compact',
    ], {
      serviceOverrides: { now: () => new Date('2026-08-01T00:00:00Z') },
    });
    assert.equal(failAudit.ok, false);
    assert.equal(failAudit.statusCode, 422);
    assert.match(failAudit.rawText ?? '', /FAIL waivers:/);

    const listRes = await dispatchGovernanceCli([
      'waivers',
      'list',
      '--root',
      dir,
      '--format',
      'markdown',
    ], {
      serviceOverrides: { now: () => new Date('2026-08-01T00:00:00Z') },
    });
    assert.equal(listRes.ok, true);
    assert.equal(listRes.statusCode, 200);
    assert.match(listRes.rawText ?? '', /Waiver Registry Audit \(FAIL\)/);
  });
});
