import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '#config/defaults/governanceDefaults.ts';
import {
  loadContextSources,
  parseEnvironmentFacts,
  parseModuleDescription,
  resolveSourceDir,
} from '../contextSource.ts';

describe('contextSource', () => {
  it('parses module frontmatter, environment facts, and returns null when core.md is missing', () => {
    const parsed = parseModuleDescription('---\ndescription: Coding style\n---\nBody line\n');
    assert.equal(parsed.description, 'Coding style');
    assert.equal(parsed.body, 'Body line\n');

    const facts = parseEnvironmentFacts('- Node 24 installed (verifiedAt: 2026-12-20)\n- Missing stamp\n');
    assert.deepEqual(facts, [
      { text: 'Node 24 installed', verifiedAt: '2026-12-20' },
      { text: 'Missing stamp', verifiedAt: null },
    ]);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-src-'));
    try {
      assert.equal(loadContextSources(dir, DEFAULT_AI_CONTEXT_CONFIG), null);
      assert.equal(resolveSourceDir(dir, DEFAULT_AI_CONTEXT_CONFIG), path.join(dir, '.ai'));

      fs.mkdirSync(path.join(dir, '.ai/modules'), { recursive: true });
      fs.writeFileSync(path.join(dir, '.ai/core.md'), '# Core\n');
      fs.writeFileSync(path.join(dir, '.ai/modules/guide.md'), '---\ndescription: Guide\n---\nContent\n');
      fs.writeFileSync(path.join(dir, '.ai/modules/environment.md'), '- Fact (verifiedAt: 2026-12-20)\n');

      const loaded = loadContextSources(dir, DEFAULT_AI_CONTEXT_CONFIG);
      assert.ok(loaded);
      assert.equal(loaded.modules.length, 1);
      assert.equal(loaded.environment.length, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
