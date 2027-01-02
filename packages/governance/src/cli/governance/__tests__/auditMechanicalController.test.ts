import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import type { RfcManifest } from '#rfc/types/score.ts';
import { handleAuditMechanical } from '../auditMechanicalController.ts';

const buildManifest = (astRule: string): RfcManifest => ({
  schemaVersion: '1.0',
  version: 'v2.61',
  name: 'engineering-rfcs',
  defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
  rules: [
    {
      id: 'RFC-001-TEST',
      rfc: 'RFC-001',
      section: '5.1',
      title: 'Test rule',
      docUrl: 'https://example.invalid/test',
      tier: 'MUST',
      weight: 10,
      appliesTo: ['**/*.ts'],
      engine: 'ast',
      astRule,
      why: 'Test',
      fixSuggestion: 'Fix',
    },
  ],
});

describe('handleAuditMechanical', () => {
  it('returns 200 when all mechanical rules have registered AST checks and 422 when uncovered', async () => {
    const okServices = createGovernanceServices({
      loadRfcManifest: async () => ({
        manifest: buildManifest('no-any'),
        source: 'mock',
        sourceMode: 'local',
      }),
    });
    const okRes = await handleAuditMechanical({
      command: 'audit-mechanical',
      args: [],
      rawArgs: [],
      flags: {},
      cwd: process.cwd(),
      services: okServices,
    });
    assert.equal(okRes.ok, true);
    assert.equal(okRes.statusCode, 200);

    const failServices = createGovernanceServices({
      loadRfcManifest: async () => ({
        manifest: buildManifest('missing-ast-rule'),
        source: 'mock',
        sourceMode: 'local',
      }),
    });
    const failRes = await handleAuditMechanical({
      command: 'audit-mechanical',
      args: [],
      rawArgs: [],
      flags: {},
      cwd: process.cwd(),
      services: failServices,
    });
    assert.equal(failRes.ok, false);
    assert.equal(failRes.statusCode, 422);
  });
});
