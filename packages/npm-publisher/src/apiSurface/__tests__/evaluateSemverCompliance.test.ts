import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { diffApiSurface } from '../diffApiSurface.ts';
import { ApiSurfaceError } from '../errors.ts';
import { classifyVersionBump, evaluateSemverCompliance } from '../evaluateSemverCompliance.ts';
import { extractApiSurface } from '../extractApiSurface.ts';

describe('evaluateSemverCompliance', () => {
  const breakingDiff = diffApiSurface(
    extractApiSurface({ dtsContent: 'export declare function a(x: string): void;' }),
    extractApiSurface({ dtsContent: 'export declare function a(x: number): void;' }),
  );

  const additiveDiff = diffApiSurface(
    extractApiSurface({ dtsContent: 'export declare const A: string;' }),
    extractApiSurface({ dtsContent: 'export declare const A: string;\nexport declare const B: number;' }),
  );

  it('classifies major, minor, patch, and none version transitions', () => {
    assert.equal(classifyVersionBump('1.2.3', '2.0.0'), 'major');
    assert.equal(classifyVersionBump('1.2.3', '1.3.0'), 'minor');
    assert.equal(classifyVersionBump('1.2.3', '1.2.4'), 'patch');
    assert.equal(classifyVersionBump('1.2.3', '1.2.3'), 'none');
  });

  it('fails closed when proposed version under-declares breaking or additive changes', () => {
    const underMajor = evaluateSemverCompliance({
      baseVersion: '1.2.0',
      proposedVersion: '1.3.0',
      diff: breakingDiff,
    });
    assert.equal(underMajor.ok, false);
    assert.equal(underMajor.actualBump, 'minor');
    assert.equal(underMajor.requiredBump, 'major');
    assert.equal(underMajor.waived, false);

    const underMinor = evaluateSemverCompliance({
      baseVersion: '1.2.0',
      proposedVersion: '1.2.1',
      diff: additiveDiff,
    });
    assert.equal(underMinor.ok, false);
    assert.equal(underMinor.requiredBump, 'minor');
  });

  it('allows under-declared bumps only when a non-empty waiverReason is provided', () => {
    const blankWaiver = evaluateSemverCompliance({
      baseVersion: '1.2.0',
      proposedVersion: '1.2.1',
      diff: breakingDiff,
      waiverReason: '   ',
    });
    assert.equal(blankWaiver.ok, false);

    const validWaiver = evaluateSemverCompliance({
      baseVersion: '1.2.0',
      proposedVersion: '1.2.1',
      diff: breakingDiff,
      waiverReason: 'Approved pre-1.0 internal hotfix (#412)',
    });
    assert.equal(validWaiver.ok, true);
    assert.equal(validWaiver.waived, true);
    assert.equal(validWaiver.waiverReason, 'Approved pre-1.0 internal hotfix (#412)');
  });

  it('throws INVALID_SEMVER_VERSION for malformed versions', () => {
    assert.throws(
      () => evaluateSemverCompliance({
        baseVersion: 'not-semver',
        proposedVersion: '1.0.0',
        diff: breakingDiff,
      }),
      (err: unknown) => err instanceof ApiSurfaceError && err.code === 'INVALID_SEMVER_VERSION',
    );
  });
});
