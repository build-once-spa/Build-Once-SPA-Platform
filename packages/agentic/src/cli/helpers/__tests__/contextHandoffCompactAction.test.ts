import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '@build-once-spa/governance/config';
import { createAgenticServices, type AgenticCliEvent } from '#agentic/index';
import { handleHandoffCompactAction } from '../contextHandoffCompactAction.ts';

const makeEvent = (cwd: string, flags: Record<string, string | boolean>): AgenticCliEvent => ({
  command: 'context',
  args: ['handoff'],
  flags,
  cwd,
  services: createAgenticServices(),
});

describe('handleHandoffCompactAction', () => {
  it('rejects invalid --max-bytes and compacts oversized HANDOFF.md', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-handoff-compact-'));
    try {
      const settings = { ...DEFAULT_AI_CONTEXT_CONFIG, handoff: { ...DEFAULT_AI_CONTEXT_CONFIG.handoff, path: 'HANDOFF.md' } };
      const bad = handleHandoffCompactAction(makeEvent(dir, { compact: true, 'max-bytes': '0' }), dir, settings, false, (v) => v);
      assert.equal(bad.ok, false);
      assert.equal(bad.exitCode, 2);

      const lines = Array.from({ length: 80 }, (_, i) => `- Checkpoint #${i + 1}: ${'y'.repeat(60)}`);
      fs.writeFileSync(path.join(dir, 'HANDOFF.md'), `# Handoff ledger\n\n## Decisions made\n\n${lines.join('\n')}\n`);

      const res = handleHandoffCompactAction(makeEvent(dir, { compact: true, 'max-bytes': '1024' }), dir, settings, false, (v) => v);
      assert.equal(res.ok, true);
      assert.match(res.rawText ?? '', /compacted \d+ entries/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
