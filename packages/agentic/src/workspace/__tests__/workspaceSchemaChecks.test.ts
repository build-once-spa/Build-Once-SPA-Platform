import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WorkspaceValidationFinding } from '../types.ts';
import {
  checkRelativeWorkspaceTarget,
  isNonEmptyString,
  validateWorkspaceRepoList,
} from '../workspaceSchemaChecks.ts';

describe('workspaceSchemaChecks', () => {
  it('validates non-empty strings, relative targets, and repo dependencies', () => {
    assert.equal(isNonEmptyString(' ok '), true);
    assert.equal(isNonEmptyString('  '), false);

    const findings: WorkspaceValidationFinding[] = [];
    checkRelativeWorkspaceTarget('repo:a.path', '/abs/path', findings);
    validateWorkspaceRepoList([{
      id: 'a',
      name: 'A',
      path: './a',
      role: 'core',
      dependsOn: ['missing'],
    }], findings);

    assert.ok(findings.some((f) => f.code === 'broken-relative-link'));
    assert.ok(findings.some((f) => f.code === 'unknown-dependency'));
  });
});
