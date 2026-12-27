import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderVerifyWorkflow } from '../verifyWorkflow.ts';

describe('renderVerifyWorkflow', () => {
  it('renders verification workflow with optional hook activation, verify, and doc budget commands', () => {
    const yaml = renderVerifyWorkflow({
      name: 'CI Verify',
      nodeVersion: '24.0.0',
      activateGitHooks: true,
      verifyCommand: 'npm run verify',
      docBudgetCommand: 'npm run doc-budget',
    });

    assert.match(yaml, /name: CI Verify/);
    assert.match(yaml, /node-version: '24\.0\.0'/);
    assert.match(yaml, /git config core\.hooksPath \.githooks/);
    assert.match(yaml, /run: npm run verify/);
    assert.match(yaml, /run: npm run doc-budget/);
  });
});
