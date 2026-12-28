import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  classifyPromptIntent,
  evaluatePreEditApproval,
  isProtectedOutOfGitPath,
  isReadOnlyShellCommand,
} from '../guardrails/index.ts';

describe('approvalGuard (#248)', () => {
  it('allows read-only tools and read-only shell commands during read-only questions', () => {
    const readRes = evaluatePreEditApproval({
      toolName: 'read_file',
      targetPaths: ['HANDOFF.md'],
      promptText: 'Are follow up changes recorded in HANDOFF.md?',
      now: '2026-12-28T12:00:00Z',
    });
    assert.equal(readRes.allowed, true);
    assert.equal(readRes.code, 'READ_ONLY_TOOL');
    assert.equal(readRes.protectedOutOfGit, true);

    const shellRes = evaluatePreEditApproval({
      toolName: 'run_command',
      command: 'git status',
      promptText: 'Check repo status?',
    });
    assert.equal(shellRes.allowed, true);
    assert.equal(shellRes.code, 'READ_ONLY_SHELL_COMMAND');
    assert.equal(isReadOnlyShellCommand('cat HANDOFF.md'), true);
    assert.equal(isReadOnlyShellCommand('cat x > HANDOFF.md'), false);
  });

  it('blocks mutations triggered by read-only questions and leaves target files byte-identical', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-guard-'));
    try {
      const handoff = path.join(dir, 'HANDOFF.md');
      const original = '# Handoff\nInitial state.\n';
      fs.writeFileSync(handoff, original);

      const res = evaluatePreEditApproval({
        toolName: 'edit_file',
        action: 'edit',
        targetPaths: ['HANDOFF.md'],
        promptText: 'are the follow up changes recorded in the handoff?',
        now: '2026-12-28T12:00:00Z',
      });

      assert.equal(res.allowed, false);
      assert.equal(res.decision, 'deny');
      assert.equal(res.code, 'READ_ONLY_QUESTION_BLOCKS_MUTATION');
      assert.equal(res.promptIntent, 'read-only-question');
      assert.equal(res.protectedOutOfGit, true);
      assert.deepEqual(res.protectedCategories, ['handoff']);
      assert.ok(res.proposedPreview);
      assert.deepEqual(res.proposedPreview.paths, ['HANDOFF.md']);
      assert.equal(fs.readFileSync(handoff, 'utf8'), original);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('protects out-of-git surfaces and requires scoped, unexpired, unused, hash-fresh approval', () => {
    const protectedTargets = [
      'HANDOFF.md',
      '.ai/handoff.md',
      'AGENTS.md',
      'CLAUDE.md',
      'GEMINI.md',
      'skills/rfc-001-audit/SKILL.md',
      '.git/hooks/pre-commit',
      'build-once-spa.config.ts',
    ];
    for (const target of protectedTargets) {
      assert.equal(isProtectedOutOfGitPath(target), true, `Expected ${target} to be protected out-of-git`);
    }

    const baseApproval = {
      approved: true,
      approver: 'user:@bbcawodu',
      approvedAt: '2026-12-28T11:55:00Z',
      expiresAt: '2026-12-28T12:30:00Z',
      scope: {
        actions: ['edit'] as const,
        paths: ['HANDOFF.md'],
        expectedTargetHashes: { 'HANDOFF.md': 'sha256:aaa' },
      },
    };

    const allowed = evaluatePreEditApproval({
      toolName: 'edit_file',
      action: 'edit',
      targetPaths: ['./HANDOFF.md'],
      promptText: 'Apply the approved edit to HANDOFF.md',
      approval: baseApproval,
      currentTargetHashes: { 'HANDOFF.md': 'sha256:aaa' },
      afterTargetHashes: { 'HANDOFF.md': 'sha256:bbb' },
      now: '2026-12-28T12:00:00Z',
    });
    assert.equal(allowed.allowed, true);
    assert.equal(allowed.code, 'APPROVED_SCOPED_MUTATION');
    assert.equal(allowed.auditEntry.approver, 'user:@bbcawodu');
    assert.deepEqual(allowed.auditEntry.beforeHashes, { 'HANDOFF.md': 'sha256:aaa' });
    assert.deepEqual(allowed.auditEntry.afterHashes, { 'HANDOFF.md': 'sha256:bbb' });

    const wrongPath = evaluatePreEditApproval({
      toolName: 'edit_file',
      targetPaths: ['AGENTS.md'],
      approval: baseApproval,
      now: '2026-12-28T12:00:00Z',
    });
    assert.equal(wrongPath.allowed, false);
    assert.equal(wrongPath.code, 'APPROVAL_PATH_MISMATCH');

    const wrongAction = evaluatePreEditApproval({
      toolName: 'delete_file',
      action: 'delete',
      targetPaths: ['HANDOFF.md'],
      approval: baseApproval,
      now: '2026-12-28T12:00:00Z',
    });
    assert.equal(wrongAction.allowed, false);
    assert.equal(wrongAction.code, 'APPROVAL_ACTION_MISMATCH');

    const staleHash = evaluatePreEditApproval({
      toolName: 'edit_file',
      targetPaths: ['HANDOFF.md'],
      approval: baseApproval,
      currentTargetHashes: { 'HANDOFF.md': 'sha256:changed' },
      now: '2026-12-28T12:00:00Z',
    });
    assert.equal(staleHash.allowed, false);
    assert.equal(staleHash.code, 'APPROVAL_STALE_TARGET_HASH');

    const expired = evaluatePreEditApproval({
      toolName: 'edit_file',
      targetPaths: ['HANDOFF.md'],
      approval: baseApproval,
      now: '2026-12-28T13:00:00Z',
    });
    assert.equal(expired.allowed, false);
    assert.equal(expired.code, 'APPROVAL_EXPIRED');

    const rejected = evaluatePreEditApproval({
      toolName: 'edit_file',
      targetPaths: ['HANDOFF.md'],
      approval: { ...baseApproval, rejected: true },
      now: '2026-12-28T12:00:00Z',
    });
    assert.equal(rejected.allowed, false);
    assert.equal(rejected.code, 'APPROVAL_REJECTED');

    const used = evaluatePreEditApproval({
      toolName: 'edit_file',
      targetPaths: ['HANDOFF.md'],
      approval: { ...baseApproval, used: true },
      now: '2026-12-28T12:00:00Z',
    });
    assert.equal(used.allowed, false);
    assert.equal(used.code, 'APPROVAL_ALREADY_USED');
  });

  it('fails open only on malformed payloads and denies unapproved mutating shell commands', () => {
    assert.equal(classifyPromptIntent(undefined), 'unknown');
    assert.equal(evaluatePreEditApproval(undefined).code, 'MALFORMED_PAYLOAD_FAIL_OPEN');
    assert.equal(evaluatePreEditApproval({ toolName: '' }).code, 'MALFORMED_PAYLOAD_FAIL_OPEN');

    const mutShell = evaluatePreEditApproval({
      toolName: 'run_command',
      command: 'rm -rf .ai/handoff.md',
    });
    assert.equal(mutShell.allowed, false);
    assert.equal(mutShell.code, 'APPROVAL_REQUIRED');
  });
});
