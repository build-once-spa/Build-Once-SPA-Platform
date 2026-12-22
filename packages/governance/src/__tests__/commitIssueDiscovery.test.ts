import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, it } from 'node:test';
import {
  applyDeliveryTransitionToGithub,
  discoverDeliveryIssuesForGithub,
  dispatchGovernanceCli,
} from '../index.ts';

describe('Terminal-gate commit & pending-prod issue discovery (#55)', () => {
  it('should discover Closes #N from commit/PRs and pending-prod queue, ignoring PR objects, and advance to live-verified', async () => {
    let issue55State = 'open';
    let issue55Labels = ['delivery:merged-pending-prod'];
    let issue58State = 'open';
    let issue58Labels = ['delivery:merged-pending-prod'];

    const server = http.createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const send = (code: number, payload: unknown) =>
        res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(payload));

      if (req.method === 'GET' && url.pathname === '/repos/acme/web/commits/sha55') {
        send(200, { commit: { message: 'fix: wire terminal FSM gates (#96)\n\nCloses #55' } });
      } else if (req.method === 'GET' && url.pathname === '/repos/acme/web/commits/sha55/pulls') {
        send(200, [{ title: 'fix: terminal gates', body: 'Resolves #55' }]);
      } else if (req.method === 'GET' && url.pathname === '/repos/acme/web/commits/sha-empty') {
        send(200, { commit: { message: 'chore: docs typo' } });
      } else if (req.method === 'GET' && url.pathname === '/repos/acme/web/commits/sha-empty/pulls') {
        send(200, [{ title: 'chore: docs typo', body: 'No ticket' }]);
      } else if (req.method === 'GET' && url.pathname === '/repos/acme/web/issues') {
        send(200, [
          { number: 58 },
          { number: 99, pull_request: { url: 'https://api.github.com/repos/acme/web/pulls/99' } },
        ]);
      } else if (req.method === 'GET' && url.pathname === '/repos/acme/web/issues/55') {
        send(200, { state: issue55State, labels: issue55Labels });
      } else if (req.method === 'GET' && url.pathname === '/repos/acme/web/issues/58') {
        send(200, { state: issue58State, labels: issue58Labels });
      } else if (req.method === 'PATCH' && url.pathname === '/repos/acme/web/issues/55') {
        issue55State = 'closed';
        send(200, { state: issue55State });
      } else if (req.method === 'PATCH' && url.pathname === '/repos/acme/web/issues/58') {
        issue58State = 'closed';
        send(200, { state: issue58State });
      } else if (req.method === 'POST' && url.pathname === '/repos/acme/web/issues/55/labels') {
        issue55Labels = ['delivery:live-verified'];
        send(200, issue55Labels);
      } else if (req.method === 'POST' && url.pathname === '/repos/acme/web/issues/58/labels') {
        issue58Labels = ['delivery:live-verified'];
        send(200, issue58Labels);
      } else if (url.pathname === '/graphql') {
        send(200, { data: { repository: { issue: { projectItems: { nodes: [] } } } } });
      } else {
        send(201, { ok: true });
      }
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const apiBaseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    try {
      const discovered = await discoverDeliveryIssuesForGithub({
        owner: 'acme', repo: 'web', fromCommitSha: 'sha55', includePendingProd: true, apiBaseUrl, token: 't',
      });
      assert.deepEqual(discovered, [55, 58]);

      const report = await applyDeliveryTransitionToGithub({
        owner: 'acme', repo: 'web', event: 'live-verified', fromCommitSha: 'sha55', includePendingProd: true,
        commitSha: 'sha55', apiBaseUrl, graphqlUrl: `${apiBaseUrl}/graphql`, token: 't',
      });
      assert.equal(report.ok, true);
      assert.deepEqual(report.results.map((r) => r.issueNumber), [55, 58]);
      assert.equal(report.results[0]?.plan.nextState, 'delivery:live-verified');
      assert.equal(issue55State, 'closed');
      assert.equal(issue58State, 'closed');

      const emptyCli = await dispatchGovernanceCli([
        'ticket-delivery', '--event', 'live-verified', '--repo', 'acme/web',
        '--from-commit', 'sha-empty', '--api-base-url', apiBaseUrl, '--dry-run',
      ]);
      assert.equal(emptyCli.ok, true);
      assert.equal(emptyCli.statusCode, 200);
    } finally {
      server.close();
    }
  });
});
