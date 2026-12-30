import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildDetectChangesJobLines, buildDocsFastPathJobLines } from '../buildOnceDocsFastPath.ts';

describe('buildOnceDocsFastPath', () => {
  it('renders Detect Changes and Docs Fast Path job blocks with optional configPath', () => {
    const changes = buildDetectChangesJobLines().join('\n');
    assert.match(changes, /changes:\n    name: Detect Changes/);
    assert.match(changes, /docs_only: \$\{\{ steps\.filter\.outputs\.docs_only \}\}/);

    const docsJob = buildDocsFastPathJobLines({ configPath: 'build-once-spa.config.ts' }, 'npm exec --no -- build-once-gov').join('\n');
    assert.match(docsJob, /docs-fast-path:\n    name: Docs Fast Path/);
    assert.match(docsJob, /check-doc-budget --root \. --config build-once-spa\.config\.ts/);
  });
});
