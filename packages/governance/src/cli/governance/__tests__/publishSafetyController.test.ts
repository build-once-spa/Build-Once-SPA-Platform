import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleAuditPublishSafety } from '../publishSafetyController.ts';

describe('cli/governance/publishSafetyController', () => {
  it('returns 200 on clean root, 422 on violations, and 400 on missing root', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-ps-ctrl-'));
    try {
      fs.writeFileSync(path.join(dir, 'app.ts'), 'export const x = 1;\n');
      const pass = await handleAuditPublishSafety({
        command: 'audit-publish-safety',
        flags: { root: dir, strict: true },
        cwd: dir,
        services: createGovernanceServices(),
      });
      assert.equal(pass.ok, true);
      assert.equal(pass.statusCode, 200);

      fs.writeFileSync(path.join(dir, '.env'), 'SECRET=abc\n');
      const fail = await handleAuditPublishSafety({
        command: 'audit-publish-safety',
        flags: { root: dir, strict: true, format: 'markdown' },
        cwd: dir,
        services: createGovernanceServices(),
      });
      assert.equal(fail.ok, false);
      assert.equal(fail.statusCode, 422);
      assert.match(fail.rawText ?? '', /Publish Safety Audit/);

      const missing = await handleAuditPublishSafety({
        command: 'audit-publish-safety',
        flags: { root: path.join(dir, 'missing') },
        cwd: dir,
        services: createGovernanceServices(),
      });
      assert.equal(missing.statusCode, 400);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
