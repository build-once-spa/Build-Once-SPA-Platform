import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { scanAgentToolingInventory } from '../inventoryScanner.ts';

describe('inventoryScanner', () => {
  it('discovers skills, index entries, tasks, package scripts, and workflows into normalized records', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-inv-scan-'));
    try {
      fs.mkdirSync(path.join(dir, 'skills', 'demo-skill'), { recursive: true });
      fs.mkdirSync(path.join(dir, '.ai', 'modules'), { recursive: true });
      fs.mkdirSync(path.join(dir, '.github', 'workflows'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'skills', 'demo-skill', 'SKILL.md'), '---\nname: demo-skill\ndescription: Demo skill\n---\nRun `build-once-agentic context check`');
      fs.writeFileSync(path.join(dir, '.ai', 'modules', 'skills-index.md'), '- `demo-skill`: Demo');
      fs.writeFileSync(path.join(dir, 'TASKS.md'), '## Task 1\nUse `demo-skill`.\n');
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ scripts: { verify: 'node scripts/ok.ts' } }));
      fs.writeFileSync(path.join(dir, '.github', 'workflows', 'ci.yml'), 'jobs:\n  test:\n    steps:\n      - run: echo demo-skill\n');

      const inv = scanAgentToolingInventory(dir, {}, () => new Date('2026-12-28T00:00:00Z'));
      assert.equal(inv.scannedAt, '2026-12-28T00:00:00.000Z');
      assert.deepEqual(inv.indexedSkillIds, ['demo-skill']);
      const skill = inv.records.find((r) => r.id === 'demo-skill');
      assert.ok(skill);
      assert.equal(skill.kind, 'skill');
      assert.equal(skill.lastAudit, null);
      assert.deepEqual(skill.mappedTasks, ['task:task-1', 'workflow:ci']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
