import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { createGovernanceServices } from '#cli/core/router.ts';
import {
  contextUsageError,
  formatContextFindings,
  handleContextHandoffSubcommand,
  handleContextRuleSubcommand,
  withContextExit,
} from '../contextControllerHelpers.ts';

describe('contextControllerHelpers', () => {
  it('formats findings and handles usage/exit wrappers', () => {
    assert.equal(contextUsageError('bad').exitCode, 2);
    assert.equal(withContextExit(contextUsageError('x'), 1).exitCode, 1);
    assert.equal(formatContextFindings([]), 'context check: 0 findings, 0 drift.');
    assert.match(formatContextFindings([{
      severity: 'error',
      code: 'c',
      path: 'p',
      message: 'm',
    }]), /ERROR c p: m/);
  });

  it('handles rule resolve usage errors and dry-run handoff generation', async () => {
    const loaded = {
      config: DEFAULT_GOVERNANCE_CONFIG,
      sourcePath: null,
      sourceKind: 'default' as const,
    };
    const event = {
      command: 'context',
      args: ['rule'],
      flags: {},
      cwd: '.',
      services: createGovernanceServices(),
    };
    const badRule = await handleContextRuleSubcommand(event, '.', loaded, false);
    assert.equal(badRule.exitCode, 2);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-help-'));
    try {
      const handoff = await handleContextHandoffSubcommand(
        {
          command: 'context',
          args: ['handoff'],
          flags: {},
          cwd: dir,
          services: createGovernanceServices({
            now: () => new Date('2026-12-27T00:00:00Z'),
            handoffProbe: {
              currentBranch: () => 'main',
              headSha: () => 'abc',
              isDirty: () => false,
              listOpenPrs: () => [],
            },
          }),
        },
        dir,
        loaded,
        true,
        false,
      );
      assert.equal(handoff.ok, true);
      assert.match(handoff.rawText ?? '', /# Handoff ledger/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
