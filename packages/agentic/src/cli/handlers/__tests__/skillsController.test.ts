import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createAgenticServices } from '#agentic/cli/router';
import { handleAgenticSkills } from '../skillsController.ts';

describe('cli/handlers/skillsController (#442)', () => {
  it('supports list, install, and check subcommands across target-dir and harnesses', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-skills-cli-'));
    const services = createAgenticServices();
    try {
      const listed = await handleAgenticSkills({ command: 'skills', args: ['list'], flags: { compact: true }, cwd: tmp, services });
      assert.equal(listed.statusCode, 200);
      assert.match(listed.rawText ?? '', /rfc-001-audit/);

      const targetDir = path.join(tmp, 'custom-skills');
      const driftRes = await handleAgenticSkills({ command: 'skills', args: ['check'], flags: { 'target-dir': targetDir, skills: 'rfc-001-audit' }, cwd: tmp, services });
      assert.equal(driftRes.statusCode, 422);
      assert.equal(driftRes.exitCode, 1);
      assert.equal(driftRes.ok, false);

      const installTarget = await handleAgenticSkills({ command: 'skills', args: ['install'], flags: { 'target-dir': targetDir, skills: 'rfc-001-audit', json: true }, cwd: tmp, services });
      assert.equal(installTarget.statusCode, 200);
      assert.equal(installTarget.exitCode, 0);

      const cleanTarget = await handleAgenticSkills({ command: 'skills', args: ['check'], flags: { 'target-dir': targetDir, skills: 'rfc-001-audit' }, cwd: tmp, services });
      assert.equal(cleanTarget.statusCode, 200);
      assert.equal(cleanTarget.exitCode, 0);

      const home = path.join(tmp, 'home');
      const driftHarness = await handleAgenticSkills({ command: 'skills', args: ['check'], flags: { harness: 'opencode', home, skills: 'rfc-001-audit' }, cwd: tmp, services });
      assert.equal(driftHarness.exitCode, 1);

      const installHarness = await handleAgenticSkills({ command: 'skills', args: ['install'], flags: { harness: 'opencode', home, skills: 'rfc-001-audit' }, cwd: tmp, services });
      assert.equal(installHarness.statusCode, 200);
      assert.equal(fs.existsSync(path.join(home, '.config', 'opencode', 'skills', 'rfc-001-audit', 'SKILL.md')), true);

      const cleanHarness = await handleAgenticSkills({ command: 'skills', args: ['check'], flags: { harness: 'opencode', home, skills: 'rfc-001-audit', json: true }, cwd: tmp, services });
      assert.equal(cleanHarness.exitCode, 0);

      const badHarness = await handleAgenticSkills({ command: 'skills', args: ['install'], flags: { harness: 'unknown', home }, cwd: tmp, services });
      assert.equal(badHarness.exitCode, 2);

      const conflict = await handleAgenticSkills({ command: 'skills', args: ['install'], flags: { 'target-dir': targetDir, harness: 'opencode' }, cwd: tmp, services });
      assert.equal(conflict.exitCode, 2);

      const badSub = await handleAgenticSkills({ command: 'skills', args: ['bogus'], flags: {}, cwd: tmp, services });
      assert.equal(badSub.exitCode, 2);

      const mined = await handleAgenticSkills({ command: 'skills', args: ['mine'], flags: { json: true }, cwd: tmp, services });
      assert.equal(mined.statusCode, 200);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
