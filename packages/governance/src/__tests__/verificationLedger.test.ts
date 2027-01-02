import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, it } from 'node:test';
import {
  applyWorkItemDeliveryTransitions, computeDeliveryTransition, createGitHubTaskTrackerAdapter,
  createJiraTaskTrackerAdapter, dispatchGovernanceCli, evaluateVerificationFloor,
  formatVerificationBoardOption, mergeGovernanceConfig, parseVerificationLedgerComment,
  requiredTiersForFloor, serializeVerificationLedgerComment, upsertVerificationRecord,
  DEFAULT_GOVERNANCE_CONFIG,
} from '../index.ts';

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });
}

describe('Tiered Verification Ledger & Delivery FSM v2 (#56)', () => {
  it('should enforce required tiers, QA > dev > agentic dominance, SHA scoping, and floor config merge', () => {
    assert.deepEqual(requiredTiersForFloor('agentic'), ['agentic']);
    assert.deepEqual(requiredTiersForFloor('dev'), ['agentic', 'dev']);
    assert.deepEqual(requiredTiersForFloor('qa'), ['agentic', 'dev', 'qa']);
    assert.deepEqual(requiredTiersForFloor('all'), ['agentic', 'dev', 'qa']);

    let ledger = upsertVerificationRecord({ entries: [] }, {
      stage: 'post-prod', tier: 'qa', status: 'pass', commitSha: 'sha-1', verifier: 'qa-lead', recordedAt: '2026-12-22T00:00:00Z',
    });
    assert.equal(evaluateVerificationFloor(ledger, {
      stage: 'post-prod',
      commitSha: 'sha-1',
      floor: 'agentic',
    }).satisfied, true);
    assert.equal(evaluateVerificationFloor(ledger, {
      stage: 'post-prod',
      commitSha: 'sha-1',
      floor: 'dev',
    }).satisfied, false);
    assert.equal(evaluateVerificationFloor(ledger, {
      stage: 'post-prod',
      commitSha: 'sha-2',
      floor: 'agentic',
    }).satisfied, false);

    ledger = upsertVerificationRecord(ledger, {
      stage: 'post-prod', tier: 'agentic', status: 'pass', commitSha: 'sha-1', verifier: 'ci', recordedAt: '2026-12-22T00:01:00Z',
    });
    const devEval = evaluateVerificationFloor(ledger, {
      stage: 'post-prod',
      commitSha: 'sha-1',
      floor: 'dev',
    });
    assert.equal(devEval.satisfied, true);
    assert.equal(formatVerificationBoardOption(devEval), 'Agentic + Dev');

    const qaEvalPending = evaluateVerificationFloor(ledger, {
      stage: 'post-prod',
      commitSha: 'sha-1',
      floor: 'qa',
    });
    assert.equal(qaEvalPending.satisfied, false);
    assert.deepEqual(qaEvalPending.missingTiers, ['dev']);

    ledger = upsertVerificationRecord(ledger, {
      stage: 'post-prod', tier: 'dev', status: 'pass', commitSha: 'sha-1', verifier: 'eng', recordedAt: '2026-12-22T00:02:00Z',
    });
    const goldEval = evaluateVerificationFloor(ledger, {
      stage: 'post-prod',
      commitSha: 'sha-1',
      floor: 'all',
    });
    assert.equal(goldEval.satisfied, true);
    assert.equal(formatVerificationBoardOption(goldEval), 'All 3 (Gold)');

    const comment = serializeVerificationLedgerComment(ledger, goldEval);
    const parsed = parseVerificationLedgerComment(comment);
    assert.equal(parsed.entries.length, 3);

    const preProdPlan = computeDeliveryTransition({
      currentState: 'delivery:in-progress', event: 'live-verified', commitSha: 'sha-1',
      verificationStage: 'pre-prod', verificationTier: 'agentic', verificationFloor: 'qa',
    });
    assert.equal(preProdPlan.nextState, 'delivery:in-progress');
    assert.equal(preProdPlan.closeIssue, false);

    const mergedCfg = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      delivery: { verification: { floor: 'dev', postProdFloor: 'all' } },
    });
    assert.equal(mergedCfg.delivery.verification.preProdFloor, 'dev');
    assert.equal(mergedCfg.delivery.verification.postProdFloor, 'all');
  });

  it('should step agentic -> dev -> qa across GitHub and Jira wire servers before closing under floor "qa"', async () => {
    const ghComments: Array<{ id: number; body: string }> = [];
    let ghLabels = ['delivery:merged-pending-prod'];
    let ghState = 'open';

    const ghServer = http.createServer(async (req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const raw = await readBody(req);
      const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      const send = (code: number, payload: unknown) => res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(payload));

      if (url.pathname === '/graphql') {
        send(200, { data: { repository: { issue: { projectItems: { nodes: [] } } } } });
      } else if (req.method === 'GET' && url.pathname === '/repos/acme/web/issues/56') {
        send(200, { number: 56, state: ghState, labels: ghLabels });
      } else if (req.method === 'GET' && url.pathname === '/repos/acme/web/issues/56/comments') {
        send(200, ghComments);
      } else if (req.method === 'POST' && url.pathname === '/repos/acme/web/issues/56/comments') {
        ghComments.push({ id: ghComments.length + 1, body: String(body['body'] ?? '') });
        send(201, { id: ghComments.length });
      } else if (req.method === 'PATCH' && url.pathname.startsWith('/repos/acme/web/issues/comments/')) {
        const found = ghComments.find((c) => String(c.id) === url.pathname.split('/').pop());
        if (found) found.body = String(body['body'] ?? '');
        send(200, found ?? {});
      } else if (req.method === 'PATCH' && url.pathname === '/repos/acme/web/issues/56') {
        ghState = String(body['state'] ?? ghState);
        send(200, { state: ghState });
      } else if (req.method === 'POST' && url.pathname === '/repos/acme/web/issues/56/labels') {
        ghLabels = [...new Set([...ghLabels, ...((body['labels'] as string[]) ?? [])])];
        send(200, ghLabels);
      } else if (req.method === 'DELETE' && url.pathname.includes('/labels/')) {
        const rm = decodeURIComponent(url.pathname.split('/').pop() ?? '');
        ghLabels = ghLabels.filter((l) => l !== rm);
        send(200, ghLabels);
      } else {
        send(201, { ok: true });
      }
    });

    const jiraComments: Array<{ id: string; body: unknown }> = [];
    let jiraLabels = ['delivery:merged-pending-prod'];
    let jiraClosed = false;

    const jiraServer = http.createServer(async (req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      const raw = await readBody(req);
      const body = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      const send = (code: number, payload?: unknown) => payload === undefined
        ? res.writeHead(code).end()
        : res.writeHead(code, { 'Content-Type': 'application/json' }).end(JSON.stringify(payload));

      if (req.method === 'GET' && url.pathname === '/rest/api/3/issue/PROJ-56') {
        send(200, {
          key: 'PROJ-56', fields: {
            summary: 'Tiered',
            status: { name: jiraClosed ? 'Done' : 'In Progress', statusCategory: { key: jiraClosed ? 'done' : 'indeterminate' } },
            labels: jiraLabels,
          }
        });
      } else if (req.method === 'PUT' && url.pathname.includes('/comment/')) {
        const found = jiraComments.find((c) => c.id === url.pathname.split('/').pop());
        if (found) found.body = body['body'];
        send(200, found ?? {});
      } else if (req.method === 'PUT' && url.pathname.startsWith('/rest/api/3/issue/')) {
        jiraLabels = ((body['fields'] as { labels?: string[] })?.labels) ?? jiraLabels;
        send(204);
      } else if (req.method === 'GET' && url.pathname.endsWith('/comment')) {
        send(200, { comments: jiraComments });
      } else if (req.method === 'POST' && url.pathname.endsWith('/comment')) {
        jiraComments.push({ id: String(jiraComments.length + 1), body: body['body'] });
        send(201, { id: String(jiraComments.length) });
      } else if (req.method === 'GET' && url.pathname.endsWith('/transitions')) {
        send(200, { transitions: [{ id: '31', to: { name: 'Done', statusCategory: { key: 'done' } } }, { id: '11', to: { name: 'In Progress', statusCategory: { key: 'indeterminate' } } }] });
      } else if (req.method === 'POST' && url.pathname.endsWith('/transitions')) {
        jiraClosed = (body['transition'] as { id?: string })?.id === '31';
        send(204);
      } else send(404);
    });

    await Promise.all([
      new Promise<void>((r) => ghServer.listen(0, '127.0.0.1', r)),
      new Promise<void>((r) => jiraServer.listen(0, '127.0.0.1', r)),
    ]);

    try {
      const ghUrl = `http://127.0.0.1:${(ghServer.address() as AddressInfo).port}`;
      const jiraUrl = `http://127.0.0.1:${(jiraServer.address() as AddressInfo).port}`;
      const ghAdapter = createGitHubTaskTrackerAdapter({
        apiBaseUrl: ghUrl,
        graphqlUrl: `${ghUrl}/graphql`,
        token: 't',
      });
      const jiraAdapter = createJiraTaskTrackerAdapter({ baseUrl: jiraUrl, bearerToken: 't' });
      const ghRef = {
        provider: 'github' as const,
        owner: 'acme',
        repo: 'web',
        number: 56,
      };
      const jiraRef = { provider: 'jira' as const, key: 'PROJ-56', projectKey: 'PROJ' };

      const s1 = await applyWorkItemDeliveryTransitions(ghAdapter, [ghRef], 'live-verified', {
        commitSha: 'abc',
        verificationTier: 'agentic',
        verificationFloor: 'qa',
      });
      assert.equal(s1.results[0]?.plan.nextState, 'delivery:merged-pending-prod');
      assert.equal(ghState, 'open');

      const s2 = await applyWorkItemDeliveryTransitions(ghAdapter, [ghRef], 'live-verified', {
        commitSha: 'abc',
        verificationTier: 'dev',
        verifier: 'alice',
        verificationFloor: 'qa',
      });
      assert.equal(s2.results[0]?.plan.nextState, 'delivery:merged-pending-prod');
      assert.equal(ghComments.length, 1);

      const s3 = await applyWorkItemDeliveryTransitions(ghAdapter, [ghRef], 'live-verified', {
        commitSha: 'abc',
        verificationTier: 'qa',
        verifier: 'bob',
        verificationFloor: 'qa',
      });
      assert.equal(s3.results[0]?.plan.nextState, 'delivery:live-verified');
      assert.equal(ghState, 'closed');

      const j1 = await applyWorkItemDeliveryTransitions(jiraAdapter, [jiraRef], 'live-verified', {
        commitSha: 'abc',
        verificationTier: 'agentic',
        verificationFloor: 'dev',
      });
      assert.equal(j1.results[0]?.plan.nextState, 'delivery:merged-pending-prod');
      assert.equal(jiraClosed, false);

      const j2 = await applyWorkItemDeliveryTransitions(jiraAdapter, [jiraRef], 'live-verified', {
        commitSha: 'abc',
        verificationTier: 'dev',
        verifier: 'alice',
        verificationFloor: 'dev',
      });
      assert.equal(j2.results[0]?.plan.nextState, 'delivery:live-verified');
      assert.equal(jiraClosed, true);
      assert.equal(jiraComments.length, 1);

      const badTier = await dispatchGovernanceCli([
        'ticket-delivery',
        '--event',
        'live-verified',
        '--work-items',
        'PROJ-56',
        '--tier',
        'bogus',
      ]);
      assert.equal(badTier.statusCode, 400);
      const badFloor = await dispatchGovernanceCli([
        'ticket-delivery',
        '--event',
        'live-verified',
        '--work-items',
        'PROJ-56',
        '--floor',
        'bogus',
      ]);
      assert.equal(badFloor.statusCode, 400);
      const okCli = await dispatchGovernanceCli([
        'ticket-delivery',
        '--event',
        'live-verified',
        '--work-items',
        'PROJ-56',
        '--jira-url',
        jiraUrl,
        '--tier',
        'qa',
        '--floor',
        'qa',
        '--sha',
        'abc',
        '--dry-run',
      ]);
      assert.equal(okCli.ok, true);
    } finally {
      ghServer.close();
      jiraServer.close();
    }
  });
});
