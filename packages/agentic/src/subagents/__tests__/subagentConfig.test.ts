import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { defineAgenticConfig } from '#agentic/context/agenticConfig';
import { SubagentConfigError } from '#agentic/subagents/readSubagentConfig';
import { normalizeSubagentHarnessId, validateSubagentsConfig } from '../subagentConfig.ts';

describe('subagents/subagentConfig (#138)', () => {
  it('validates defineAgenticConfig subagents/delegation and rejects invalid IDs, depth, cycles, skills, and Zone 1', () => {
    const valid = defineAgenticConfig({
      subagents: {
        verifier: {
          description: 'Runs verification gates',
          taskClass: 'code-and-unit-test',
          role: 'mechanical',
          skills: ['multi-repo-verify'],
          maxSteps: 10,
          canDelegate: false,
        },
      },
      delegation: {
        maxDepth: 1,
        maxParallel: 2,
        adapters: [
          'antigravity',
          'opencode',
          'claude-code',
          'codex',
          'copilot',
        ],
      },
    });
    assert.ok(valid);
    assert.equal(normalizeSubagentHarnessId('antigravity'), 'agy');
    assert.equal(normalizeSubagentHarnessId('claude-code'), 'claude');

    assert.throws(() => defineAgenticConfig({ subagents: { Bad_Id: { description: 'x', taskClass: 'read-only-audit' } } }), SubagentConfigError);
    assert.throws(() => defineAgenticConfig({ subagents: { runner: { description: ' ', taskClass: 'read-only-audit' } } }), SubagentConfigError);
    assert.throws(() => defineAgenticConfig({
      subagents: {
        runner: {
          description: 'ok',
          taskClass: 'read-only-audit',
          canDelegate: true,
        }
      }
    }), SubagentConfigError);
    assert.throws(() => defineAgenticConfig({ delegation: { maxDepth: 2 }, subagents: { runner: { description: 'ok', taskClass: 'read-only-audit' } } }), SubagentConfigError);
    assert.throws(() => defineAgenticConfig({
      subagents: {
        releaser: {
          description: 'ok',
          taskClass: 'code-and-unit-test',
          tools: ['gh_merge_pr'],
        }
      }
    }), /Zone 1/i);

    const cycleRes = validateSubagentsConfig({
      'agent-a': { description: 'A', taskClass: 'read-only-audit', parentAllowlist: ['agent-b'] },
      'agent-b': { description: 'B', taskClass: 'read-only-audit', parentAllowlist: ['agent-a'] },
    });
    assert.equal(cycleRes.ok, false);
    assert.ok(cycleRes.issues.some((i) => i.code === 'SUBAGENT_CYCLE_DETECTED'));

    const unknownSkill = validateSubagentsConfig(
      {
        verifier: {
          description: 'V',
          taskClass: 'read-only-audit',
          skills: ['nonexistent-skill'],
        }
      },
      undefined,
      { knownSkills: new Set(['multi-repo-verify']) },
    );
    assert.equal(unknownSkill.ok, false);
    assert.ok(unknownSkill.issues.some((i) => i.code === 'UNKNOWN_SKILL'));
  });
});
