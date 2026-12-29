import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generateAllSubagentAdapters } from '../generators.ts';
import { validateSubagentsConfig } from '../subagentConfig.ts';
import { parseSimpleToml } from '../toml.ts';

describe('subagents/generators (#138)', () => {
  it('generates golden outputs for agy, OpenCode V2, Claude Code, Codex TOML, and Copilot', () => {
    const validated = validateSubagentsConfig(
      {
        auditor: {
          description: 'Read-only security and RFC compliance auditor',
          taskClass: 'read-only-audit',
          role: 'planner',
          skills: ['rfc-001-audit'],
          maxSteps: 8,
          canDelegate: false,
        },
      },
      { maxDepth: 1, maxParallel: 2, adapters: ['agy', 'opencode', 'claude', 'codex', 'copilot'] },
    );
    assert.equal(validated.ok, true);

    const artifacts = generateAllSubagentAdapters(validated.subagents, validated.delegation);
    assert.equal(artifacts.length, 5);

    const agy = artifacts.find((a) => a.harness === 'agy');
    assert.equal(agy?.relativePath, '.agents/agents/auditor.md');
    assert.ok(agy?.content.includes('  - read_file'));
    assert.equal(agy?.content.includes('write_file'), false);

    const oc = artifacts.find((a) => a.harness === 'opencode');
    assert.equal(oc?.relativePath, '.opencode/agents/auditor.md');
    assert.ok(oc?.content.includes('mode: subagent'));
    assert.ok(oc?.content.includes('permissions:'));
    assert.ok(oc?.content.includes('  - task:deny'));
    assert.ok(oc?.content.includes('steps: 8'));
    assert.equal(oc?.content.includes('\ntools:'), false);
    assert.equal(oc?.content.includes('\nmaxSteps:'), false);

    const claude = artifacts.find((a) => a.harness === 'claude');
    assert.equal(claude?.relativePath, '.claude/agents/auditor.md');
    assert.ok(claude?.content.includes('tools: Read, Grep, Glob'));
    assert.ok(claude?.content.includes('skills: rfc-001-audit'));
    assert.ok(claude?.content.includes('maxTurns: 8'));
    assert.equal(claude?.content.includes('Agent'), false);

    const codex = artifacts.find((a) => a.harness === 'codex');
    assert.equal(codex?.relativePath, '.codex/agents/auditor.toml');
    const parsedToml = parseSimpleToml(codex?.content ?? '');
    assert.equal(parsedToml['name'], 'auditor');
    assert.equal(parsedToml['description'], 'Read-only security and RFC compliance auditor');
    assert.ok(parsedToml['developer_instructions']?.includes('Max depth: `1`'));

    const copilot = artifacts.find((a) => a.harness === 'copilot');
    assert.equal(copilot?.relativePath, '.github/agents/auditor.agent.md');
    assert.ok(copilot?.content.includes('include-custom-instructions: true'));
    assert.ok(copilot?.content.includes('  - read'));
  });
});
