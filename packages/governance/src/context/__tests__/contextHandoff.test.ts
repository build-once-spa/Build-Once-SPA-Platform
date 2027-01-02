import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '#config/defaults/governanceDefaults.ts';
import {
  buildHandoff,
  HANDOFF_SECTIONS,
  parseHandoffNotes,
  writeHandoff,
} from '../contextHandoff.ts';

describe('contextHandoff', () => {
  it('parses section notes, builds 7-section ledger with injected probe, and writes to disk', async () => {
    const notesMap = parseHandoffNotes('## Next steps\n- Finish PR #2\n## Never-do constraints\n- Never force push\n');
    assert.match(notesMap.get('Next steps') ?? '', /Finish PR #2/);

    const settings = { ...DEFAULT_AI_CONTEXT_CONFIG, handoff: { ...DEFAULT_AI_CONTEXT_CONFIG.handoff, repos: ['acme/web'] } };
    const md = await buildHandoff({
      rootDir: '.',
      settings,
      sources: {
        core: 'core',
        modules: [],
        environment: [{ text: 'node 24', verifiedAt: '2026-01-01' }],
      },
      notes: '## Next steps\n- Merge queue item 1',
      now: new Date('2026-12-27T00:00:00Z'),
      probe: {
        currentBranch: () => 'feat/x',
        headSha: () => 'abc1234',
        isDirty: () => false,
        listOpenPrs: (repo) => [{
          repo,
          number: 5,
          title: 'Feat',
          branch: 'feat/x',
          deliveryState: 'delivery:in-progress',
        }],
      },
    });

    for (const sec of HANDOFF_SECTIONS) assert.ok(md.includes(`## ${sec}`));
    assert.match(md, /acme\/web#5/);
    assert.match(md, /Merge queue item 1/);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-handoff-wr-'));
    try {
      const outPath = writeHandoff(dir, settings, md);
      assert.equal(fs.readFileSync(outPath, 'utf8'), md);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
