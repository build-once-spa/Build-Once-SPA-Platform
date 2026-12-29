import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { formatSkillMiningMarkdown, mineConversationSkills } from '../skillMiner.ts';

describe('skills/miner/skillMiner', () => {
  it('clusters repeatable workflows, redacts PII, deduplicates bundled/overlay skills, and ranks by ROI/effort', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-skill-miner-'));
    try {
      const agyDir = path.join(tmp, 'agy');
      const ocDir = path.join(tmp, 'opencode');
      const overlayDir = path.join(tmp, 'overlay-skills');
      fs.mkdirSync(agyDir, { recursive: true });
      fs.mkdirSync(ocDir, { recursive: true });
      fs.mkdirSync(path.join(overlayDir, 'workspace-context-sync'), { recursive: true });
      fs.writeFileSync(path.join(overlayDir, 'workspace-context-sync', 'SKILL.md'), '# overlay\n', 'utf8');

      const fakeToken = ['ghp', 'fixtureToken99999999999999'].join('_');
      const fakePath = ['/Us', 'ers/dev/workspace'].join('');

      fs.writeFileSync(
        path.join(agyDir, 'history.jsonl'),
        [
          JSON.stringify({ display: `Run gh pr checks with ${fakeToken} in ${fakePath}`, timestamp: 1700000000000 }),
          JSON.stringify({ display: 'Run context sync and verify HANDOFF.md', timestamp: 1700000001000 }),
          JSON.stringify({ display: 'Check context handoff on Project #1', timestamp: 1700000002000 }),
          JSON.stringify({ display: 'Run topological test:coverage:gate across packages', timestamp: 1700000003000 }),
          JSON.stringify({ display: 'Verify bench:tv topological build', timestamp: 1700000004000 }),
          JSON.stringify({ display: 'Run ts.createSourceFile codemod ratchet', timestamp: 1700000005000 }),
          JSON.stringify({ display: 'Check codemod strictness rules', timestamp: 1700000006000 }),
        ].join('\n'),
        'utf8',
      );
      fs.writeFileSync(
        path.join(ocDir, 'session.jsonl'),
        JSON.stringify({ content: 'Triage gh pr waiting for status check and re-run' }),
        'utf8',
      );

      const report = mineConversationSkills({
        agyDir,
        openCodeDir: ocDir,
        overlaySkillsDir: overlayDir,
        existingSkills: ['rfc-001-audit'],
        minOccurrences: 2,
      });
      assert.equal(report.schemaVersion, '1.0');
      assert.equal(report.scannedEntries, 8);
      assert.equal(report.redactionCounts.tokens, 1);
      assert.equal(report.redactionCounts.paths, 1);
      assert.equal(report.existingSkills.includes('rfc-001-audit'), true);
      assert.equal(report.existingSkills.includes('modular-web-components'), true);
      assert.equal(report.existingSkills.includes('workspace-context-sync'), true);
      assert.equal(report.deduplicatedExisting.some((d) => d.startsWith('workspace-context-sync')), true);
      assert.equal(report.deduplicatedExisting.some((d) => d.startsWith('ast-codemod-migration')), true);

      assert.deepEqual(
        report.candidates.map((c) => c.id),
        ['gh-pr-triage', 'multi-repo-verify'],
      );
      assert.equal(report.candidates[0]?.targetHome, 'agentic');
      assert.equal(report.candidates[0]?.score, 9);
      assert.equal(report.candidates[1]?.targetHome, 'overlay');
      assert.equal(report.candidates[1]?.score, 6);
      assert.doesNotMatch(JSON.stringify(report.candidates), new RegExp(fakeToken));

      const md = formatSkillMiningMarkdown(report);
      assert.match(md, /# Skill Mining Report/);
      assert.match(md, /\*\*gh-pr-triage\*\*/);

      const empty = mineConversationSkills({ minOccurrences: 5 });
      assert.match(formatSkillMiningMarkdown(empty), /No unpromoted repeatable workflow candidates/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
