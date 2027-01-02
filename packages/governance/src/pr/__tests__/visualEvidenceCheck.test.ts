import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_PR_POLICY } from '#config/defaults/changesetDefaults.ts';
import { evaluateVisualEvidence } from '../visualEvidenceCheck.ts';

describe('evaluateVisualEvidence', () => {
  const policy = DEFAULT_PR_POLICY.visualEvidence;

  it('flags relative images and missing Before/After hosted images when UI files change', () => {
    const bad = evaluateVisualEvidence(
      {
        body: '## Before & After Visual Evidence\n![local](assets/shot.png)\n![b](https://img.example.test/b.png)',
        changedPaths: ['src/views/home.ts'],
      },
      policy,
    );
    assert.ok(bad.some((f) => f.code === 'RELATIVE_VISUAL_EVIDENCE_PATH'));
    assert.ok(bad.some((f) => f.code === 'MISSING_VISUAL_EVIDENCE'));
  });

  it('passes with 2+ hosted images or No visual change exemption', () => {
    const good = evaluateVisualEvidence(
      {
        body: '## Before & After Visual Evidence\n![before](https://cdn.example.test/a.png)\n![after](https://cdn.example.test/b.png)',
        changedPaths: ['src/views/home.ts'],
      },
      policy,
    );
    assert.deepEqual(good, []);

    const exempt = evaluateVisualEvidence(
      { body: 'No visual change: token refactor only.', changedPaths: ['src/views/home.ts'] },
      policy,
    );
    assert.deepEqual(exempt, []);
  });

  it('requires surface-specific evidence for transitively impacted surfaces', () => {
    const missing = evaluateVisualEvidence(
      {
        body: '## Before & After Visual Evidence\n![a](https://cdn.example.test/a.png)\n![b](https://cdn.example.test/b.png)',
        changedPaths: ['packages/core/src/math.ts'],
        transitivelyImpactedSurfaces: [{
          id: 'web',
          label: 'Web App',
          globs: ['apps/web/**'],
          packages: ['@org/web'],
        }],
      },
      policy,
    );
    assert.ok(missing.some((f) => f.code === 'MISSING_VISUAL_EVIDENCE'));

    const present = evaluateVisualEvidence(
      {
        body: '## Before & After Visual Evidence\n### Web App\n![a](https://cdn.example.test/a.png)\n![b](https://cdn.example.test/b.png)',
        changedPaths: ['packages/core/src/math.ts'],
        transitivelyImpactedSurfaces: [{
          id: 'web',
          label: 'Web App',
          globs: ['apps/web/**'],
          packages: ['@org/web'],
        }],
      },
      policy,
    );
    assert.deepEqual(present, []);
  });

  it('rejects plain No visual change when requireVerifiedNoVisualChange is enabled without 0.00% proof', () => {
    const strictPolicy = { ...policy, requireVerifiedNoVisualChange: true };
    const rejected = evaluateVisualEvidence(
      { body: 'No visual change: CSS refactor.', changedPaths: ['src/views/home.ts'] },
      strictPolicy,
    );
    assert.ok(rejected.some((f) => f.code === 'MISSING_VISUAL_EVIDENCE'));

    const verified = evaluateVisualEvidence(
      { body: 'No visual change: 0.00% pixel diff verified.', changedPaths: ['src/views/home.ts'] },
      strictPolicy,
    );
    assert.deepEqual(verified, []);

    const labeled = evaluateVisualEvidence(
      {
        body: 'Refactor only',
        labels: ['chore:no-ui-visual-change'],
        changedPaths: ['src/views/home.ts'],
      },
      strictPolicy,
    );
    assert.deepEqual(labeled, []);
  });
});
