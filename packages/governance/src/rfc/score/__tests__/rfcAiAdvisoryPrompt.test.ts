import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { buildCompactAdvisoryPrompt, extractAdvisoryItems } from '../rfcAiAdvisoryPrompt.ts';

describe('rfcAiAdvisoryPrompt', () => {
  it('builds bounded prompt snippets and extracts JSON findings from model output', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-adv-prompt-'));
    try {
      fs.writeFileSync(path.join(dir, 'a.ts'), 'export const a = 1;\n');
      const prompt = buildCompactAdvisoryPrompt(
        [{
          id: 'R1',
          rfc: 'RFC-001',
          section: '§7.5',
          title: 'Title',
          docUrl: 'https://example.test',
          tier: 'SHOULD',
          weight: 5,
          appliesTo: ['*.ts'],
          engine: 'semantic',
          rubric: 'Check clarity.',
          why: 'w',
          fixSuggestion: 'f',
        }],
        dir,
        ['a.ts'],
      );
      assert.match(prompt, /R1 \(RFC-001 §7\.5\): Check clarity\./);
      assert.match(prompt, /FILE: a\.ts/);

      const items = extractAdvisoryItems(JSON.stringify({
        choices: [{ message: { content: '```json\n{"findings":[{"ruleId":"R1","file":"a.ts","line":1,"message":"Fix"}]}\n```' } }],
      }));
      assert.equal(items.length, 1);
      assert.equal(items[0]?.ruleId, 'R1');
      assert.deepEqual(extractAdvisoryItems('{}'), []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
