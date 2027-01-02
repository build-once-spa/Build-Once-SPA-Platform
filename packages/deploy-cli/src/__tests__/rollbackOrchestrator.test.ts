import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  dispatchCliCommand,
  isAgenticKillSwitchActive,
  openAutoRevertPullRequest,
  resolveLastLiveVerifiedSha,
} from '../index.ts';

function startWireServer(
  handler: (method: string, url: string, body: string) => { status: number; json: unknown },
): Promise<{ readonly baseUrl: string; close(): Promise<void> }> {
  return new Promise((resolve) => {
    const server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        const out = handler(req.method ?? 'GET', req.url ?? '/', Buffer.concat(chunks).toString('utf8'));
        res.writeHead(out.status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(out.json));
      });
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () => new Promise<void>((r) => server.close(() => r())),
      });
    });
  });
}

test('isAgenticKillSwitchActive respects 1 and true and defaults false', () => {
  assert.equal(isAgenticKillSwitchActive({}), false);
  assert.equal(isAgenticKillSwitchActive({ AGENTIC_KILL_SWITCH: '0' }), false);
  assert.equal(isAgenticKillSwitchActive({ AGENTIC_KILL_SWITCH: '1' }), true);
  assert.equal(isAgenticKillSwitchActive({ AGENTIC_KILL_SWITCH: 'TRUE' }), true);
});

test('resolveLastLiveVerifiedSha finds prior verified SHA excluding failedSha', async () => {
  const wire = await startWireServer((_m, url) => {
    if (url.includes('/issues?')) return { status: 200, json: [{ number: 67, body: 'Closed' }] };
    if (url.includes('/issues/67/comments')) {
      return {
        status: 200,
        json: [
          { body: 'Live verified at SHA `a1b2c3d4e5f60718293a4b5c6d7e8f9012345678`' },
          { body: 'Live verified at SHA `deadbeef1234567890abcdef1234567890abcdef`' },
        ],
      };
    }
    return { status: 404, json: {} };
  });

  try {
    const found = await resolveLastLiveVerifiedSha({
      repo: 'build-once-spa/Build-Once-SPA-Platform',
      failedSha: 'deadbeef1234567890abcdef1234567890abcdef',
      apiBaseUrl: wire.baseUrl,
      token: 'test-token',
    });
    assert.deepEqual(found, {
      sha: 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678',
      issueNumber: 67,
      source: 'comment',
    });
  } finally {
    await wire.close();
  }
});

test('openAutoRevertPullRequest creates conflict-free revert commit, branch, and unmerged PR', async () => {
  const calls: string[] = [];
  const wire = await startWireServer((method, url, body) => {
    calls.push(`${method} ${url}`);
    if (method === 'GET' && url.includes('/commits/deadbeef1234')) return { status: 200, json: { parents: [{ sha: 'parent1111' }] } };
    if (method === 'GET' && url.includes('/git/commits/parent1111')) return { status: 200, json: { tree: { sha: 'tree2222' } } };
    if (method === 'GET' && url.includes('/git/ref/heads/main')) return { status: 200, json: { object: { sha: 'head3333' } } };
    if (method === 'POST' && url.endsWith('/git/commits')) {
      const parsed = JSON.parse(body) as { tree: string; parents: string[] };
      assert.equal(parsed.tree, 'tree2222');
      assert.deepEqual(parsed.parents, ['head3333']);
      return { status: 201, json: { sha: 'rev4444' } };
    }
    if (method === 'POST' && url.endsWith('/git/refs')) return { status: 201, json: {} };
    if (method === 'POST' && url.endsWith('/pulls')) {
      return { status: 201, json: { number: 105, html_url: 'https://github.com/org/repo/pull/105' } };
    }
    return { status: 404, json: {} };
  });

  try {
    const res = await openAutoRevertPullRequest({
      repo: 'org/repo',
      failedSha: 'deadbeef1234',
      issues: ['63'],
      reason: 'HTTP 500 on /version.json',
      apiBaseUrl: wire.baseUrl,
      token: 'test-token',
      env: {},
    });
    assert.equal(res.ok, true);
    assert.equal(res.prNumber, 105);
    assert.equal(res.branchName, 'revert/sha-deadbeef');
    assert.equal(res.revertCommitSha, 'rev4444');
    assert.equal(calls.length, 6);
  } finally {
    await wire.close();
  }
});

test('openAutoRevertPullRequest halts on AGENTIC_KILL_SWITCH=1 and fails safe on HTTP 403', async () => {
  const halted = await openAutoRevertPullRequest({
    repo: 'org/repo',
    failedSha: 'deadbeef1234',
    env: { AGENTIC_KILL_SWITCH: '1' },
  });
  assert.equal(halted.ok, false);
  assert.equal(halted.haltedByKillSwitch, true);

  const wire = await startWireServer(() => ({ status: 403, json: { message: 'Resource not accessible' } }));
  try {
    const perm = await openAutoRevertPullRequest({
      repo: 'org/repo',
      failedSha: 'deadbeef1234',
      apiBaseUrl: wire.baseUrl,
      token: 'read-only',
      env: {},
    });
    assert.equal(perm.ok, false);
    assert.equal(perm.skippedPermission, true);
    assert.equal(perm.status, 403);
  } finally {
    await wire.close();
  }
});

test('openAutoRevertPullRequest surfaces contents-write hint when branch creation returns 404', async () => {
  const wire = await startWireServer((method, url) => {
    if (method === 'GET' && url.includes('/commits/deadbeef1234')) return { status: 200, json: { parents: [{ sha: 'parent1111' }] } };
    if (method === 'GET' && url.includes('/git/commits/parent1111')) return { status: 200, json: { tree: { sha: 'tree2222' } } };
    if (method === 'GET' && url.includes('/git/ref/heads/main')) return { status: 200, json: { object: { sha: 'head3333' } } };
    if (method === 'POST' && url.endsWith('/git/commits')) return { status: 201, json: { sha: 'rev4444' } };
    if (method === 'POST' && url.endsWith('/git/refs')) return { status: 404, json: {} };
    return { status: 404, json: {} };
  });

  try {
    const res = await openAutoRevertPullRequest({
      repo: 'org/repo',
      failedSha: 'deadbeef1234',
      apiBaseUrl: wire.baseUrl,
      token: 'read-only',
      env: {},
    });
    assert.equal(res.ok, false);
    assert.equal(res.status, 404);
    assert.match(res.reason ?? '', /contents: write/);
  } finally {
    await wire.close();
  }
});

test('rollback CLI executes auto-last-verified REST rollback + auto-revert PR and honors kill switch', async () => {
  const wire = await startWireServer((method, url) => {
    if (url.includes('/issues?')) return { status: 200, json: [{ number: 12, body: 'SHA `11223344`' }] };
    if (url.includes('/issues/12/comments')) return { status: 200, json: [] };
    if (method === 'GET' && url.includes('/v1beta1/sites/demo/releases')) {
      return { status: 200, json: { releases: [{ message: 'sha:11223344', version: { name: 'sites/demo/versions/v9' } }] } };
    }
    if (method === 'POST' && url.includes('/v1beta1/sites/demo/releases')) return { status: 200, json: { name: 'sites/demo/releases/r10' } };
    if (method === 'GET' && url.includes('/commits/bad00001')) return { status: 200, json: { parents: [{ sha: 'p1' }] } };
    if (method === 'GET' && url.includes('/git/commits/p1')) return { status: 200, json: { tree: { sha: 't1' } } };
    if (method === 'GET' && url.includes('/git/ref/heads/main')) return { status: 200, json: { object: { sha: 'h1' } } };
    if (method === 'POST' && url.endsWith('/git/commits')) return { status: 201, json: { sha: 'rv1' } };
    if (method === 'POST' && url.endsWith('/git/refs')) return { status: 201, json: {} };
    if (method === 'POST' && url.endsWith('/pulls')) return { status: 201, json: { number: 88, html_url: 'https://github.com/o/r/pull/88' } };
    return { status: 404, json: {} };
  });

  try {
    const res = await dispatchCliCommand([
      'rollback', '--provider', 'gcp-firebase-hosting', '--project', 'p', '--site', 'demo',
      '--auto-last-verified', '--repo', 'o/r', '--failed-sha', 'bad00001',
      '--execute-rest', '--firebase-api-url', wire.baseUrl,
      '--open-revert-pr', '--api-base-url', wire.baseUrl, '--issues', '63',
    ]);
    assert.equal(res.statusCode, 200);
    const data = res.body.data as { targetReleaseId: string; restRollback?: { releaseName: string }; revertPr?: { prNumber: number } };
    assert.equal(data.targetReleaseId, '11223344');
    assert.equal(data.restRollback?.releaseName, 'sites/demo/releases/r10');
    assert.equal(data.revertPr?.prNumber, 88);

    process.env['AGENTIC_KILL_SWITCH'] = '1';
    try {
      const halted = await dispatchCliCommand([
        'rollback',
        '--target-sha',
        '11223344',
        '--project',
        'p',
        '--site',
        'demo',
      ]);
      assert.equal(halted.statusCode, 409);
    } finally {
      delete process.env['AGENTIC_KILL_SWITCH'];
    }
  } finally {
    await wire.close();
  }
});

test('rollback CLI runs post-rollback --verify-url provenance check and fails closed 422 on mismatch', async () => {
  const wire = await startWireServer((method, url) => {
    if (method === 'GET' && url.includes('/v1beta1/sites/demo/releases')) {
      return { status: 200, json: { releases: [{ message: 'sha:11223344', version: { name: 'sites/demo/versions/v9' } }] } };
    }
    if (method === 'POST' && url.includes('/v1beta1/sites/demo/releases')) return { status: 200, json: { name: 'sites/demo/releases/r10' } };
    return { status: 404, json: {} };
  });

  try {
    const pass = await dispatchCliCommand(
      [
        'rollback',
        '--provider',
        'gcp-firebase-hosting',
        '--project',
        'p',
        '--site',
        'demo',
        '--target-sha',
        '11223344',
        '--execute-rest',
        '--firebase-api-url',
        wire.baseUrl,
        '--verify-url',
        'https://demo.web.app/',
      ],
      {
        serviceOverrides: {
          verifyLiveDeployment: async (opts) => {
            assert.equal(opts.url, 'https://demo.web.app/');
            assert.equal(opts.expectedSha, '11223344');
            return { ok: true, targetUrl: opts.url, checks: [] } as never;
          },
        },
      },
    );
    assert.equal(pass.statusCode, 200);

    const fail = await dispatchCliCommand(
      [
        'rollback',
        '--provider',
        'gcp-firebase-hosting',
        '--project',
        'p',
        '--site',
        'demo',
        '--target-sha',
        '11223344',
        '--execute-rest',
        '--firebase-api-url',
        wire.baseUrl,
        '--verify-url',
        'https://demo.web.app/',
      ],
      {
        serviceOverrides: {
          verifyLiveDeployment: async (opts) => ({
            ok: false,
            targetUrl: opts.url,
            checks: [],
          } as never),
        },
      },
    );
    assert.equal(fail.statusCode, 422);
    assert.equal(fail.body.type, 'Rollback Verification Failed');
  } finally {
    await wire.close();
  }
});
