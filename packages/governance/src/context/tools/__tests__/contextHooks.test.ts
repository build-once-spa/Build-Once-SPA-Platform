import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  ANTIGRAVITY_FLAT_HOOK_EVENTS,
  ANTIGRAVITY_GROUPED_HOOK_EVENTS,
  formatContextHooksReport,
  isAntigravityFlatHookEvent,
  isAntigravityGroupedHookEvent,
  validateContextHooks,
} from '../contextHooks.ts';

describe('contextHooks', () => {
  it('freezes Antigravity flat and grouped hook event sets with runtime guards', () => {
    assert.equal(Object.isFrozen(ANTIGRAVITY_FLAT_HOOK_EVENTS), true);
    assert.equal(Object.isFrozen(ANTIGRAVITY_GROUPED_HOOK_EVENTS), true);
    assert.equal(isAntigravityFlatHookEvent('SessionStart'), true);
    assert.equal(isAntigravityFlatHookEvent('PreInvocation'), true);
    assert.equal(isAntigravityFlatHookEvent('PostInvocation'), true);
    assert.equal(isAntigravityFlatHookEvent('Stop'), true);
    assert.equal(isAntigravityFlatHookEvent('PreToolUse'), false);
    assert.equal(isAntigravityGroupedHookEvent('PreToolUse'), true);
    assert.equal(isAntigravityGroupedHookEvent('PostToolUse'), true);
    assert.equal(isAntigravityGroupedHookEvent('SessionStart'), false);
  });

  it('validates git hooks and agent hook specs + scripts cleanly', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ctx-hooks-'));
    try {
      fs.mkdirSync(path.join(dir, '.githooks'), { recursive: true });
      const gitHook = path.join(dir, '.githooks/pre-push');
      fs.writeFileSync(gitHook, '#!/bin/sh\nexit 0\n');
      fs.chmodSync(gitHook, 0o755);

      const agentScript = path.join(dir, '.githooks/check.mjs');
      fs.writeFileSync(agentScript, 'console.log("ok");\n');
      fs.writeFileSync(path.join(dir, 'hooks.json'), JSON.stringify({
        preEdit: { PreToolUse: [{ matcher: 'Edit', hooks: [{ type: 'command', command: 'node .githooks/check.mjs' }] }] },
      }));

      const okRes = validateContextHooks(dir, {
        git: { hooksPath: '.githooks', files: ['.githooks/pre-push'] },
        agents: [{
          harness: 'claude',
          specFile: 'hooks.json',
          scriptRoot: '.',
          expectedNames: ['preEdit'],
          requiredMatcher: 'Edit',
          requiredType: 'command',
          scriptPaths: { preEdit: '.githooks/check.mjs' },
        }],
      }, { readGitHooksPath: () => '.githooks' });

      assert.equal(okRes.ok, true);
      assert.match(formatContextHooksReport(okRes), /problems=0/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('distinguishes Antigravity flat lifecycle events from grouped tool events', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-agy-hooks-'));
    try {
      fs.mkdirSync(path.join(dir, '.githooks'), { recursive: true });
      const script = path.join(dir, '.githooks/lifecycle.mjs');
      fs.writeFileSync(script, 'console.log("ok");\n');

      fs.writeFileSync(path.join(dir, 'agy-hooks.json'), JSON.stringify({
        lifecycle: {
          SessionStart: [{ command: 'node .githooks/lifecycle.mjs', timeout: 5000 }],
          PreInvocation: [{ type: 'command', command: 'node .githooks/lifecycle.mjs' }],
          PostInvocation: [{ command: 'node .githooks/lifecycle.mjs' }],
          Stop: [{ command: 'node .githooks/lifecycle.mjs' }],
          PreToolUse: [{ matcher: 'Edit', hooks: [{ type: 'command', command: 'node .githooks/lifecycle.mjs' }] }],
          PostToolUse: [{ matcher: 'Edit', hooks: [{ command: 'node .githooks/lifecycle.mjs' }] }],
        },
      }));

      const okRes = validateContextHooks(dir, {
        git: null,
        agents: [{
          harness: 'antigravity',
          specFile: 'agy-hooks.json',
          scriptRoot: '.',
          expectedNames: ['lifecycle'],
          requiredMatcher: 'Edit',
          scriptPaths: { lifecycle: '.githooks/lifecycle.mjs' },
        }],
      });
      assert.equal(okRes.ok, true, okRes.problems.join('\n'));

      fs.writeFileSync(path.join(dir, 'agy-hooks.json'), JSON.stringify({
        lifecycle: {
          SessionStart: [{ matcher: 'Edit', hooks: [{ command: 'node .githooks/lifecycle.mjs' }] }],
          PreToolUse: [{ command: 'node .githooks/lifecycle.mjs' }],
        },
      }));

      const badRes = validateContextHooks(dir, {
        git: null,
        agents: [{
          harness: 'antigravity',
          specFile: 'agy-hooks.json',
          scriptRoot: '.',
          expectedNames: ['lifecycle'],
          requiredMatcher: 'Edit',
          scriptPaths: { lifecycle: '.githooks/lifecycle.mjs' },
        }],
      });
      assert.equal(badRes.ok, false);
      assert.equal(badRes.problems.length, 3);
      assert.match(badRes.problems[0] ?? '', /MISSING hook command antigravity\/lifecycle\/SessionStart/);
      assert.match(badRes.problems[1] ?? '', /HOOK matcher mismatch antigravity\/lifecycle/);
      assert.match(badRes.problems[2] ?? '', /MISSING command hook entries antigravity\/lifecycle\/PreToolUse/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
