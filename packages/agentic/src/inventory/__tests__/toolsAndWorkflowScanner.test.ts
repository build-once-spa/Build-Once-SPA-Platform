import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { scanToolsAndWorkflows } from '../toolsAndWorkflowScanner.ts';
import type { AgentToolingRecord } from '../types.ts';

describe('inventory toolsAndWorkflowScanner', () => {
  it('discovers scriptDirs tools and workflowGlobs workflows', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-inv-tw-'));
    try {
      fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
      fs.mkdirSync(path.join(dir, '.github', 'workflows'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'scripts', 'helper.ts'), 'console.log("hi");\n');
      fs.writeFileSync(path.join(dir, '.github', 'workflows', 'check.yml'), 'steps:\n  - run: build-once-agentic context check\n');
      const records: AgentToolingRecord[] = [];
      scanToolsAndWorkflows(dir, { scriptDirs: ['scripts'], workflowGlobs: ['.github/workflows/*.yml'] }, [], records);
      assert.equal(records.some((r) => r.id === 'tool:scripts/helper.ts'), true);
      assert.equal(records.some((r) => r.id === 'workflow:check'), true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
