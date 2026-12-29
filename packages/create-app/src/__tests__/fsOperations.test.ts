import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkScaffoldSync, writeScaffold } from '#create-app/fsOperations';
import { planScaffold } from '#create-app/planner';

describe('fsOperations', () => {
  it('detects missing, modified, and extra files in checkScaffoldSync', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'fs-ops-test-'));
    try {
      const plan = planScaffold({ framework: 'zero-dep', appName: 'fs-demo' });
      await writeScaffold(plan, tmpDir, false);

      const clean = await checkScaffoldSync(plan, tmpDir);
      assert.equal(clean.inSync, true);

      await fs.rm(path.join(tmpDir, 'version.json'));
      const missingRes = await checkScaffoldSync(plan, tmpDir);
      assert.equal(missingRes.inSync, false);
      assert.ok(missingRes.drift.some((d) => d.path === 'version.json' && d.kind === 'missing'));
    } finally {
      await fs.rm(tmpDir, { recursive: true, force: true });
    }
  });
});
