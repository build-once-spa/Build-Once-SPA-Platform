import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  mergeBundle,
  mergeContextInstallConfig,
  mergeCoverage,
  mergeDuplicates,
  mergeHooks,
} from '../mergeAiContextTools.ts';

describe('mergeAiContextTools', () => {
  it('merges install, bundle, and duplicates with documented defaults', () => {
    assert.equal(mergeContextInstallConfig(null), null);
    const install = mergeContextInstallConfig(null, {
      homeDir: '/home/dev',
      requiredSources: ['a'],
      files: [{ from: 'a.md', to: 'b.md' }],
    });
    assert.equal(install?.homeDir, '/home/dev');
    assert.equal(install?.files.length, 1);

    const bundle = mergeBundle(null, {
      sections: [{
        kind: 'file',
        path: 's.md',
        heading: 'Sec',
        extensions: ['.md'],
      }],
    });
    assert.equal(bundle?.output, 'dist/portable-knowledge.md');
    assert.deepEqual(bundle?.sections[0]?.extensions, ['.md']);

    const dups = mergeDuplicates(null, { roots: ['docs'] });
    assert.equal(dups?.minWords, 12);
    assert.equal(dups?.jaccardThreshold, 0.85);
  });

  it('merges coverage and hooks configurations cleanly', () => {
    const cov = mergeCoverage(null, {
      sourceDirs: ['src'],
      archives: [{ name: 'arch', file: 'docs/archive.md' }],
      tasks: { file: 'TASKS.md', headingsFile: 'H.md' },
      provenance: { file: 'HANDOFF.md', externalRoot: '../ext' },
    });
    assert.deepEqual(cov?.sourceExtensions, ['.md']);
    assert.equal(cov?.provenance?.externalRoot, '../ext');

    const hooks = mergeHooks(null, {
      git: { hooksPath: '.githooks', files: ['pre-commit'] },
      agents: [{ harness: 'codex', specFile: 'spec.json', expectedNames: ['pre'] }],
    });
    assert.equal(hooks?.git?.hooksPath, '.githooks');
    assert.equal(hooks?.agents[0]?.scriptRoot, '.');
  });
});
