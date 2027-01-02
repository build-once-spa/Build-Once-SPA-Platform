import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_AI_CONTEXT_CONFIG } from '@build-once-spa/governance/config';
import { createAgenticServices, type AgenticCliEvent } from '#agentic/index';
import { handleContextRuleList } from '../contextRuleListAction.ts';

const makeEvent = (cwd: string, flags: Record<string, string | boolean>): AgenticCliEvent => ({
  command: 'context',
  args: ['rule', 'list'],
  flags,
  cwd,
  services: createAgenticServices(),
});

describe('handleContextRuleList', () => {
  it('filters rules by --cue and --tier and rejects invalid --tier', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-rule-list-'));
    try {
      fs.mkdirSync(path.join(dir, '.ai/modules'), { recursive: true });
      fs.mkdirSync(path.join(dir, '.ai/rules'), { recursive: true });
      fs.writeFileSync(path.join(dir, '.ai/core.md'), '# Core\n');
      fs.writeFileSync(path.join(dir, '.ai/modules/eng.md'), '---\ndescription: eng\n---\n<!-- rule:A-1 -->\n<!-- rule:A-2 -->\n');
      fs.writeFileSync(
        path.join(dir, '.ai/rules/registry.json'),
        JSON.stringify({
          schemaVersion: '1.0',
          rules: [
            {
              id: 'RULE-1',
              scope: 'global',
              tier: 'MUST',
              title: 'First',
              cues: ['ALWAYS', 'PRE-EDIT'],
              module: 'eng',
              anchor: 'A-1',
            },
            {
              id: 'RULE-2',
              scope: 'global',
              tier: 'SHOULD',
              title: 'Second',
              cues: ['DOCS'],
              module: 'eng',
              anchor: 'A-2',
            },
          ],
        }),
      );

      const settings = {
        ...DEFAULT_AI_CONTEXT_CONFIG,
        rules: {
          scope: 'global' as const,
          registryPath: '.ai/rules/registry.json',
          digest: { enabled: true, verbatimIds: [] },
        },
      };

      const bad = handleContextRuleList(makeEvent(dir, { tier: 'INVALID' }), dir, settings, (v) => v);
      assert.equal(bad.ok, false);
      assert.equal(bad.exitCode, 2);

      const byCue = handleContextRuleList(makeEvent(dir, { cue: 'docs' }), dir, settings, (v) => v);
      assert.equal(byCue.ok, true);
      assert.match(byCue.rawText ?? '', /RULE-2/);
      assert.doesNotMatch(byCue.rawText ?? '', /RULE-1/);

      const byTier = handleContextRuleList(makeEvent(dir, { tier: 'MUST' }), dir, settings, (v) => v);
      assert.equal(byTier.ok, true);
      assert.match(byTier.rawText ?? '', /RULE-1/);
      assert.doesNotMatch(byTier.rawText ?? '', /RULE-2/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
