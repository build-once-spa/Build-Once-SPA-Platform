import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import type { RfcRuleSpec } from '#rfc/types/score.ts';
import { runRfcAiAdvisory } from '../rfcAiAdvisory.ts';

describe('runRfcAiAdvisory', () => {
  const semanticRule: RfcRuleSpec = {
    id: 'RFC-SEM-1',
    rfc: 'RFC-001',
    section: '§7.5',
    title: 'Clear naming',
    docUrl: 'https://example.test/doc',
    tier: 'SHOULD',
    weight: 5,
    appliesTo: ['src/**/*.ts'],
    engine: 'semantic',
    rubric: 'Use clear names.',
    why: 'Clarity helps.',
    fixSuggestion: 'Rename symbol.',
  };

  it('skips non-blockingly when token is absent or HTTP fails and parses advisory findings when OK', async () => {
    const noTok = await runRfcAiAdvisory([semanticRule], ['src/a.ts'], {
      rootDir: '.',
      aiAdvisory: true,
      resolveEnv: () => undefined,
    });
    assert.deepEqual(noTok.findings, []);
    assert.match(noTok.note ?? '', /skipped/);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ai-adv-'));
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/a.ts'), 'export const x = 1;\n');

      const httpErr = await runRfcAiAdvisory([semanticRule], ['src/a.ts'], {
        rootDir: dir,
        aiAdvisory: true,
        aiToken: 'tok',
        fetchImpl: async () => new Response('fail', { status: 502 }),
      });
      assert.deepEqual(httpErr.findings, []);
      assert.match(httpErr.note ?? '', /HTTP 502/);

      const okRes = await runRfcAiAdvisory([semanticRule], ['src/a.ts'], {
        rootDir: dir,
        aiAdvisory: true,
        resolveEnv: (k) => (k === 'RFC_AI_TOKEN' ? 'tok' : undefined),
        fetchImpl: async () => new Response(JSON.stringify({
          choices: [{
            message: {
              content: JSON.stringify({
                findings: [{
                  ruleId: 'RFC-SEM-1',
                  file: 'src/a.ts',
                  line: 1,
                  message: 'Rename x',
                }]
              })
            }
          }],
        }), { status: 200 }),
      });
      assert.equal(okRes.findings.length, 1);
      assert.equal(okRes.findings[0]?.blocking, false);
      assert.equal(okRes.findings[0]?.penalty, 0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
