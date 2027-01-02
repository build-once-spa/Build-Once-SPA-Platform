import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WorkspaceValidationFinding } from '../types.ts';
import { checkWorkspaceBudgets, checkWorkspaceOutputSafety } from '../workspaceSafetyChecks.ts';

describe('workspaceSafetyChecks', () => {
  it('flags budget overruns and workstation paths', () => {
    const findings: WorkspaceValidationFinding[] = [];
    checkWorkspaceBudgets(
      {
        coreBytes: 9_000,
        maxL0Bytes: 8_192,
        repoMapBytes: 100,
        toolchainBytes: 100,
        maxModuleBytes: 12_288,
      },
      findings,
    );
    checkWorkspaceOutputSafety('core.md', '/Users/alice/secret', '/w/.ai', new Set(), false, findings);

    assert.ok(findings.some((f) => f.code === 'budget-exceeded'));
    assert.ok(findings.some((f) => f.code === 'workstation-path'));
  });
});
