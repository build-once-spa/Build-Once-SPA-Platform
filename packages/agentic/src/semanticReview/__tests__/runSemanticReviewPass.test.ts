import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isSemanticReviewError } from '../errors.ts';
import { createRubricRegistry } from '../rubricRegistry.ts';
import { runSemanticReviewPass } from '../runSemanticReviewPass.ts';
import { validateSemanticReviewResult } from '../schema.ts';
import type { EvidenceModuleMetricInput, SemanticReviewerPort } from '../types.ts';

const SAMPLE_MODULES: readonly EvidenceModuleMetricInput[] = [
  {
    path: 'packages/agentic/src/router/resolveAgentTarget.ts',
    loc: 140,
    churn: 8,
    exportedSymbols: 4,
    riskSignals: ['routing-policy'],
    diffSnippet: '+ export const resolveAgentTarget = () => ...',
  },
  {
    path: 'packages/agentic/src/cli/main.ts',
    loc: 27,
    churn: 2,
    exportedSymbols: 1,
  },
];

describe('semanticReview runSemanticReviewPass', () => {
  it('executes deterministic selection + fake reviewer and emits schema-validated audit log', async () => {
    const fakeReviewer: SemanticReviewerPort = {
      review: async ({ evidencePacket, rubric }) => ({
        modelId: 'deterministic-fake-v1',
        findings: [
          {
            evidenceId: evidencePacket.selectedEvidence[0]?.evidenceId ?? '',
            path: evidencePacket.selectedEvidence[0]?.path ?? '',
            criterionId: rubric.criteria[0]?.id ?? '',
            severity: 'medium',
            summary: 'Verify policy override precedence.',
            recommendation: 'Add boundary test for override precedence.',
            confidence: 0.9,
          },
        ],
      }),
    };

    const result = await runSemanticReviewPass({
      targetRef: 'feat/415',
      modules: SAMPLE_MODULES,
      reviewer: fakeReviewer,
      now: () => new Date('2026-12-30T00:00:00.000Z'),
    });

    assert.equal(result.ok, true);
    assert.equal(result.schemaVersion, '1.0.0');
    assert.equal(result.rubricId, 'architecture-risk');
    assert.equal(result.rubricVersion, '1.0.0');
    assert.equal(result.auditLog.modelId, 'deterministic-fake-v1');
    assert.equal(result.auditLog.timestampIso, '2026-12-30T00:00:00.000Z');
    assert.equal(result.auditLog.evidenceIds.length, 2);
    assert.equal(result.findings.length, 1);
    assert.equal(validateSemanticReviewResult(result).ok, true);
  });

  it('fails closed when reviewer is unconfigured or rubric is unknown', async () => {
    await assert.rejects(
      () => runSemanticReviewPass({ targetRef: 'HEAD', modules: SAMPLE_MODULES }),
      (err: unknown) => isSemanticReviewError(err) && err.code === 'UNCONFIGURED_REVIEWER',
    );

    const fakeReviewer: SemanticReviewerPort = {
      review: async () => ({ modelId: 'fake', findings: [] }),
    };

    await assert.rejects(
      () => runSemanticReviewPass({
        targetRef: 'HEAD',
        modules: SAMPLE_MODULES,
        rubricId: 'missing',
        reviewer: fakeReviewer,
      }),
      (err: unknown) => isSemanticReviewError(err) && err.code === 'UNKNOWN_RUBRIC',
    );
  });

  it('rejects hallucinated evidenceId, unknown criterionId, and sensitive leaks', async () => {
    const hallucinatingReviewer: SemanticReviewerPort = {
      review: async () => ({
        modelId: 'fake',
        findings: [
          {
            evidenceId: 'ev-999-hallucinated',
            path: 'src/fake.ts',
            criterionId: 'boundary-leakage',
            severity: 'high',
            summary: 'Hallucinated evidence.',
            recommendation: 'Ignore.',
            confidence: 0.8,
          },
        ],
      }),
    };

    await assert.rejects(
      () => runSemanticReviewPass({
        targetRef: 'HEAD',
        modules: SAMPLE_MODULES,
        reviewer: hallucinatingReviewer,
      }),
      (err: unknown) => isSemanticReviewError(err) && err.code === 'SCHEMA_VALIDATION_FAILED',
    );

    const leakingReviewer: SemanticReviewerPort = {
      review: async ({ evidencePacket, rubric }) => ({
        modelId: 'fake',
        findings: [
          {
            evidenceId: evidencePacket.selectedEvidence[0]?.evidenceId ?? '',
            path: evidencePacket.selectedEvidence[0]?.path ?? '',
            criterionId: rubric.criteria[0]?.id ?? '',
            severity: 'high',
            summary: 'Leaked path /Users/alice/secret/repo',
            recommendation: 'Redact.',
            confidence: 0.9,
          },
        ],
      }),
    };

    await assert.rejects(
      () => runSemanticReviewPass({
        targetRef: 'HEAD',
        modules: SAMPLE_MODULES,
        reviewer: leakingReviewer,
      }),
      (err: unknown) => isSemanticReviewError(err) && err.code === 'SECRET_OR_PATH_LEAK',
    );
  });

  it('supports custom versioned rubric registries and rejects invalid rubric definitions', () => {
    const registry = createRubricRegistry();
    assert.ok(registry.list().length >= 2);
    assert.throws(
      () =>
        registry.register({
          schemaVersion: '1.0.0',
          id: '',
          version: '1.0.0',
          title: 'Bad',
          description: 'Bad',
          promptTemplate: '',
          criteria: [],
        }),
      (err: unknown) => isSemanticReviewError(err) && err.code === 'INVALID_RUBRIC_DEFINITION',
    );
  });
});
