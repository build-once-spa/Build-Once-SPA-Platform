import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WorkspaceDependencyDepthReport } from '#lint/dependencyDepthCheck.ts';
import { formatDependencyDepthMarkdown, formatDependencyDepthTable } from '../dependencyDepthFormat.ts';

describe('dependencyDepthFormat', () => {
  const sample: WorkspaceDependencyDepthReport = {
    packages: [
      {
        name: '@acme/core',
        dir: 'packages/core',
        depth: 1,
        fanIn: 1,
        fanOut: 0,
        dependencies: [],
        excluded: false,
      },
      {
        name: '@acme/app',
        dir: 'packages/app',
        depth: 2,
        fanIn: 0,
        fanOut: 1,
        dependencies: ['@acme/core'],
        excluded: false,
      },
    ],
    internalEdges: 1,
    waveCount: 2,
    maxDepth: 2,
    maxIncludedDepth: 2,
    criticalPath: ['@acme/core', '@acme/app'],
    cycles: [],
    warnings: ['@acme/app: depth warning'],
    violations: ['@acme/app: depth violation'],
  };

  it('formats Markdown and terminal table outputs with critical path and findings', () => {
    const md = formatDependencyDepthMarkdown(sample);
    assert.match(md, /## Workspace Dependency-Depth Metrics/);
    assert.match(md, /`@acme\/core -> @acme\/app`/);
    assert.match(md, /### Violations/);

    const table = formatDependencyDepthTable(sample);
    assert.match(table, /Workspace Dependency Depth: 2 packages, 1 internal edges, 2 waves/);
    assert.match(table, /@acme\/app/);
    assert.match(table, /Violations:/);
  });
});
