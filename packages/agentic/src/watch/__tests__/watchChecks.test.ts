import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { watchPullRequestChecks } from '../watchChecks.ts';

describe('agentic watch watchChecks', () => {
  it('classifies passing, metadata-only, and code-failure PR checks via injected gh runner', async () => {
    const pass = await watchPullRequestChecks({
      repo: 'org/repo',
      pr: 12,
      failFast: true,
      runner: async () => ({
        exitCode: 0,
        stdout: JSON.stringify([{ name: 'lint', bucket: 'pass' }]),
        stderr: '',
      }),
    });
    assert.equal(pass.ok, true);
    assert.equal(pass.classification, 'pass');

    const metaFail = await watchPullRequestChecks({
      repo: 'org/repo',
      pr: 12,
      failFast: false,
      adaptive: true,
      runner: async (args) => {
        if (args[0] === 'run') {
          return { exitCode: 0, stdout: 'Missing ticket section in PR body', stderr: '' };
        }
        return {
          exitCode: 0,
          stdout: JSON.stringify([{
            name: 'check-pr',
            bucket: 'fail',
            link: 'https://github.com/org/repo/actions/runs/99',
          }]),
          stderr: '',
        };
      },
    });
    assert.equal(metaFail.ok, false);
    assert.equal(metaFail.classification, 'metadata-only');

    const policyFail = await watchPullRequestChecks({
      repo: 'org/repo',
      pr: 12,
      failFast: true,
      adaptive: true,
      runner: async () => ({
        exitCode: 0,
        stdout: JSON.stringify([{
          name: 'PR Policy',
          bucket: 'fail',
          link: 'https://github.com/org/repo/actions/runs/100',
        }]),
        stderr: '',
      }),
    });
    assert.equal(policyFail.ok, false);
    assert.equal(policyFail.classification, 'metadata-only');
  });
});
