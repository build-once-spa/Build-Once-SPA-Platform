import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  classifyPromptIntent,
  collectOutOfGitCategories,
  isProtectedOutOfGitPath,
  isReadOnlyShellCommand,
} from '../classifiers.ts';

describe('guardrails classifiers', () => {
  it('classifies prompts, out-of-git protected paths, categories, and shell commands', () => {
    assert.equal(classifyPromptIntent('are follow up changes recorded in HANDOFF.md?'), 'read-only-question');
    assert.equal(classifyPromptIntent('please edit HANDOFF.md now'), 'execution-request');
    assert.equal(isProtectedOutOfGitPath('HANDOFF.md'), true);
    assert.equal(isProtectedOutOfGitPath('src/app.ts'), false);
    assert.deepEqual(collectOutOfGitCategories(['HANDOFF.md', 'skills/a/SKILL.md']), ['handoff', 'skill']);
    assert.equal(isReadOnlyShellCommand('git status'), true);
    assert.equal(isReadOnlyShellCommand('echo x > HANDOFF.md'), false);
  });
});
