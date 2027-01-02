import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isSemanticReviewError } from '../errors.ts';
import { computeModuleGravityScore, selectDeterministicEvidence } from '../evidenceSelector.ts';
import { validateEvidencePacket } from '../schema.ts';
import type { EvidenceModuleMetricInput } from '../types.ts';

describe('semanticReview evidenceSelector', () => {
  const fixtureModules: readonly EvidenceModuleMetricInput[] = [
    {
      path: 'src/low.ts',
      loc: 30,
      churn: 1,
      exportedSymbols: 2,
    },
    {
      path: 'src/high.ts',
      loc: 200,
      churn: 12,
      exportedSymbols: 8,
      riskSignals: ['dynamic-import', 'cross-layer-import'],
      diffSnippet: 'x'.repeat(100),
    },
    {
      path: 'src/tieA.ts',
      loc: 100,
      churn: 5,
      exportedSymbols: 5,
    },
    {
      path: 'src/tieB.ts',
      loc: 100,
      churn: 5,
      exportedSymbols: 5,
    },
  ];

  it('ranks modules deterministically regardless of input order and preserves full-scan metrics', () => {
    const forward = selectDeterministicEvidence('pr-415', fixtureModules, { maxModules: 2, maxDiffChars: 40 });
    const reversed = selectDeterministicEvidence('pr-415', [...fixtureModules].reverse(), {
      maxModules: 2,
      maxDiffChars: 40,
    });

    assert.equal(forward.schemaVersion, '1.0.0');
    assert.equal(forward.packetId, reversed.packetId);
    assert.deepEqual(forward.selectedEvidence, reversed.selectedEvidence);
    assert.equal(forward.metrics.totalModulesScanned, 4);
    assert.equal(forward.metrics.selectedCount, 2);
    assert.equal(forward.metrics.totalLoc, 430);
    assert.equal(forward.metrics.riskSignalCount, 2);
    const highMod = fixtureModules[1];
    assert.ok(highMod);
    assert.equal(forward.metrics.maxGravityScore, computeModuleGravityScore(highMod));
    assert.equal(forward.selectedEvidence[0]?.path, 'src/high.ts');
    assert.equal(forward.selectedEvidence[1]?.path, 'src/tieA.ts');
    assert.ok(forward.selectedEvidence[0]?.diffSnippet?.endsWith('... [truncated]'));
    assert.equal(validateEvidencePacket(forward).ok, true);
  });

  it('fails closed on invalid targetRef or negative metrics', () => {
    assert.throws(
      () => selectDeterministicEvidence('', fixtureModules),
      (err: unknown) => isSemanticReviewError(err) && err.code === 'INVALID_EVIDENCE_INPUT',
    );
    assert.throws(
      () => selectDeterministicEvidence('HEAD', [{
        path: 'src/bad.ts',
        loc: -1,
        churn: 0,
        exportedSymbols: 0,
      }]),
      (err: unknown) => isSemanticReviewError(err) && err.code === 'INVALID_EVIDENCE_INPUT',
    );
  });
});
