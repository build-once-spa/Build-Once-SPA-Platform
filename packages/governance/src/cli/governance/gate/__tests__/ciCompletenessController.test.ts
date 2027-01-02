import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { dispatchGovernanceCli } from '#cli/core/router.ts';
import { CI_COMPLETENESS_STATE } from '#pr/ciCompleteness/enums.ts';

const HEAD_SHA = 'deadbeef1234567';

describe('check-ci-completeness CLI controller', () => {
  it('returns 400 when --repo or --pr is missing', async () => {
    const res = await dispatchGovernanceCli(['check-ci-completeness', '--repo', 'acme/web']);
    assert.equal(res.statusCode, 400);
    assert.equal(res.ok, false);
  });

  it('returns 200 when all expected check-runs complete with success on PR head SHA', async () => {
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input);
      if (url.endsWith('/pulls/42')) {
        return new Response(JSON.stringify({ head: { sha: HEAD_SHA } }), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          check_runs: [
            {
              name: 'build',
              head_sha: HEAD_SHA,
              status: 'completed',
              conclusion: 'success',
            },
            {
              name: 'test',
              head_sha: HEAD_SHA,
              status: 'completed',
              conclusion: 'success',
            },
          ],
        }),
        { status: 200 },
      );
    };

    const res = await dispatchGovernanceCli(
      [
        'check-ci-completeness',
        '--repo',
        'acme/web',
        '--pr',
        '42',
        '--expected',
        'build,test',
      ],
      { serviceOverrides: { fetchImpl } },
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.ok, true);
  });

  it('returns 422 SHA_MISMATCH when --sha differs from PR head SHA', async () => {
    const fetchImpl: typeof fetch = async () =>
      new Response(JSON.stringify({ head: { sha: HEAD_SHA } }), { status: 200 });

    const res = await dispatchGovernanceCli(
      [
        'check-ci-completeness',
        '--repo',
        'acme/web',
        '--pr',
        '42',
        '--sha',
        'stale000',
        '--expected',
        'build',
      ],
      { serviceOverrides: { fetchImpl } },
    );
    assert.equal(res.statusCode, 422);
    assert.equal(res.ok, false);
    assert.equal((res.body.data as { state?: string })?.state, CI_COMPLETENESS_STATE.SHA_MISMATCH);
  });
});
