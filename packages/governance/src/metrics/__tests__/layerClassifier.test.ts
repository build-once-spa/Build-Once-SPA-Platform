import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { classifyArchitectureLayers } from '../layerClassifier.ts';

describe('layerClassifier', () => {
  it('classifies >=7 architectural layers, computes owner breadth, and reports misclassifications', () => {
    const report = classifyArchitectureLayers([
      {
        relPath: 'src/components/Button.ts',
        owner: '@alice',
        imports: ['src/adapters/s3Storage.ts'],
      },
      { relPath: 'src/state/store.ts', owner: '@alice' },
      { relPath: 'src/services/api.ts', owner: '@alice' },
      { relPath: 'src/adapters/s3Storage.ts', owner: '@alice' },
      { relPath: 'src/platform/device.ts', owner: '@alice' },
      { relPath: 'src/contracts/types.ts', owner: '@alice' },
      { relPath: 'src/domain/rules.ts', owner: '@alice' },
    ]);

    assert.equal(report.schemaVersion, '1.0');
    assert.equal(report.ok, false);
    assert.ok(report.distinctLayersPresent.length >= 7);
    assert.equal(report.layerCounts.ui, 1);
    assert.equal(report.layerCounts.state, 1);
    assert.equal(report.layerCounts.service, 1);
    assert.equal(report.layerCounts.data_infra, 1);
    assert.equal(report.layerCounts.platform, 1);
    assert.equal(report.layerCounts.contracts, 1);
    assert.equal(report.layerCounts.domain, 1);
    assert.equal(report.ownerBreadth[0]?.breadthScore, 1);
    assert.equal(report.misclassifications.length, 1);
    assert.equal(report.misclassifications[0]?.fromLayer, 'ui');
    assert.equal(report.misclassifications[0]?.targetLayer, 'data_infra');
  });
});
