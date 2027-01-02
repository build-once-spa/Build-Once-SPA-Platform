import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createAgenticServices } from '#agentic/cli/router';
import { dispatchAgenticCli } from '#agentic/index';
import { handleAgenticSkills } from '../skillsController.ts';

describe('cli/handlers/skillsController (#442)', () => {
  it('supports list, doctor, bootstrap, expose, sync, and context --skills', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-skills-cli-'));
    const services = createAgenticServices();
    try {
      const fromDir = path.join(tmp, 'from');
      const home = path.join(tmp, 'home');
      const storeDir = path.join(tmp, 'store');
      fs.mkdirSync(path.join(fromDir, 'rfc-001-audit'), { recursive: true });
      fs.writeFileSync(path.join(fromDir, 'rfc-001-audit/SKILL.md'), '---\nname: rfc-001-audit\ndescription: Audits RFC-001.\n---\n# Audit\n');

      const listed = await handleAgenticSkills({
        command: 'skills',
        args: ['list'],
        flags: { from: fromDir, compact: true },
        cwd: tmp,
        services,
      });
      assert.equal(listed.statusCode, 200);
      assert.match(listed.rawText ?? '', /rfc-001-audit/);
      assert.equal((await handleAgenticSkills({
        command: 'skills',
        args: ['doctor'],
        flags: { strict: true, 'store-dir': storeDir },
        cwd: tmp,
        services,
      })).exitCode, 1);
      assert.equal((await handleAgenticSkills({
        command: 'skills',
        args: ['doctor'],
        flags: { from: fromDir, strict: true },
        cwd: tmp,
        services,
      })).exitCode, 0);
      assert.equal((await handleAgenticSkills({
        command: 'skills',
        args: ['bootstrap'],
        flags: {
          'store-dir': storeDir,
          'dry-run': true,
          json: true,
        },
        cwd: tmp,
        services,
      })).exitCode, 0);

      const targetDir = path.join(tmp, 'custom-skills');
      const driftRes = await handleAgenticSkills({
        command: 'skills',
        args: ['check'],
        flags: {
          from: fromDir,
          'target-dir': targetDir,
          skills: 'rfc-001-audit',
        },
        cwd: tmp,
        services,
      });
      assert.equal(driftRes.statusCode, 422);
      assert.equal(driftRes.exitCode, 1);
      assert.equal(driftRes.ok, false);

      const installTarget = await handleAgenticSkills({
        command: 'skills',
        args: ['install'],
        flags: {
          from: fromDir,
          'target-dir': targetDir,
          skills: 'rfc-001-audit',
          json: true,
        },
        cwd: tmp,
        services,
      });
      assert.equal(installTarget.statusCode, 200);
      assert.equal(installTarget.exitCode, 0);

      const cleanTarget = await handleAgenticSkills({
        command: 'skills',
        args: ['check'],
        flags: {
          from: fromDir,
          'target-dir': targetDir,
          skills: 'rfc-001-audit',
        },
        cwd: tmp,
        services,
      });
      assert.equal(cleanTarget.statusCode, 200);
      assert.equal(cleanTarget.exitCode, 0);

      const driftHarness = await handleAgenticSkills({
        command: 'skills',
        args: ['check'],
        flags: {
          from: fromDir,
          harness: 'opencode',
          home,
          skills: 'rfc-001-audit',
        },
        cwd: tmp,
        services,
      });
      assert.equal(driftHarness.exitCode, 1);

      const installHarness = await handleAgenticSkills({
        command: 'skills',
        args: ['sync'],
        flags: {
          from: fromDir,
          harnesses: 'opencode,agents',
          home,
          skills: 'rfc-001-audit',
        },
        cwd: tmp,
        services,
      });
      assert.equal(installHarness.statusCode, 200);
      assert.equal(fs.existsSync(path.join(home, '.config', 'opencode', 'skills', 'rfc-001-audit', 'SKILL.md')), true);
      assert.equal(fs.existsSync(path.join(home, '.agents', 'skills', 'rfc-001-audit', 'SKILL.md')), true);

      const cleanHarness = await handleAgenticSkills({
        command: 'skills',
        args: ['expose'],
        flags: {
          from: fromDir,
          harness: 'opencode',
          home,
          skills: 'rfc-001-audit',
          check: true,
          json: true,
        },
        cwd: tmp,
        services,
      });
      assert.equal(cleanHarness.exitCode, 0);

      const badHarness = await handleAgenticSkills({
        command: 'skills',
        args: ['install'],
        flags: { harness: 'unknown', home },
        cwd: tmp,
        services,
      });
      assert.equal(badHarness.exitCode, 2);

      const conflict = await handleAgenticSkills({
        command: 'skills',
        args: ['install'],
        flags: { 'target-dir': targetDir, harness: 'opencode' },
        cwd: tmp,
        services,
      });
      assert.equal(conflict.exitCode, 2);

      const badSub = await handleAgenticSkills({
        command: 'skills',
        args: ['bogus'],
        flags: {},
        cwd: tmp,
        services,
      });
      assert.equal(badSub.exitCode, 2);

      const mined = await handleAgenticSkills({
        command: 'skills',
        args: ['mine'],
        flags: { json: true },
        cwd: tmp,
        services,
      });
      assert.equal(mined.statusCode, 200);
      assert.equal((await dispatchAgenticCli([
        'context',
        'install',
        '--skills',
        '--harnesses',
        'agents',
        '--scope',
        'project',
        '--dry-run',
      ], { cwd: tmp })).ok, true);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
