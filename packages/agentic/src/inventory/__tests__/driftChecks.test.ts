import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { runInventoryDriftChecks } from '../driftChecks.ts';
import type { AgentToolingInventory } from '../types.ts';

describe('inventory driftChecks', () => {
  it('enforces exemptions and flags expired exemptions in enforce mode', () => {
    const inventory: AgentToolingInventory = {
      rootDir: '/tmp/none',
      scannedAt: '2026-12-28T00:00:00.000Z',
      indexedSkillIds: ['s1'],
      knownCliCommands: ['context check'],
      records: [{
        id: 's1', kind: 'skill', sourcePath: 'skills/s1/SKILL.md', entryPoints: [],
        referencedPaths: [], pins: [{ target: 'manifest', version: 'v2.34' }],
        installTargets: [], mappedTasks: ['task:t1'], status: 'active', lastAudit: null,
      }],
    };

    const suppressed = runInventoryDriftChecks(inventory, {
      severity: 'enforce',
      canonicalPins: { manifest: 'v2.49' },
      exemptions: [{
        target: 's1',
        owner: '@bbcawodu',
        reason: 'migrating',
        expiry: '2027-01-30',
      }],
    }, () => new Date('2026-12-28T00:00:00Z'));
    assert.equal(suppressed.findings.length, 0);
    assert.equal(suppressed.exemptedFindings.length, 1);

    const expired = runInventoryDriftChecks(inventory, {
      severity: 'enforce',
      canonicalPins: { manifest: 'v2.49' },
      exemptions: [{
        target: 's1',
        owner: '@bbcawodu',
        reason: 'migrating',
        expiry: '2026-12-01',
      }],
    }, () => new Date('2026-12-28T00:00:00Z'));
    assert.equal(expired.findings.some((f) => f.code === 'EXPIRED_EXEMPTION'), true);
    assert.equal(expired.findings.some((f) => f.code === 'STALE_PIN'), true);
  });
});
