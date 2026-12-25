import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  DEFAULT_GOVERNANCE_CONFIG,
  computePriorityScore,
  dispatchGovernanceCli,
  formatPriorityScoreMarkdown,
  mergeGovernanceConfig,
  orderByPriorityScore,
  reconcilePriorityScore,
  resolvePriorityScorePolicy,
  type TrackerFetchLike,
} from '../index.ts';

interface FakeField {
  id: string;
  name: string;
  dataType: 'NUMBER';
}
interface FakeIssue {
  repo: string;
  number: number;
  state: 'OPEN' | 'CLOSED';
  title: string;
}
interface FakeItem {
  id: string;
  issue: FakeIssue;
  numbers: Map<string, number>;
}
interface FakeBoard {
  projectId: string;
  fields: FakeField[];
  items: FakeItem[];
}
interface FakeApi {
  boards: Map<string, FakeBoard>;
  calls: string[];
  fetchImpl: TrackerFetchLike;
}

function createFakeApi(): FakeApi {
  const master: FakeBoard = {
    projectId: 'PVT_master',
    fields: [
      { id: 'f-roi', name: 'ROI', dataType: 'NUMBER' },
      { id: 'f-effort', name: 'Effort Points', dataType: 'NUMBER' },
      { id: 'f-score', name: 'Score', dataType: 'NUMBER' },
      { id: 'f-rank', name: 'Rank', dataType: 'NUMBER' },
    ],
    items: [
      { id: 'M1', issue: { repo: 'acme/demo', number: 1, state: 'OPEN', title: 'One' }, numbers: new Map([['f-roi', 7], ['f-effort', 0.5], ['f-score', 14], ['f-rank', 1]]) },
      { id: 'M2', issue: { repo: 'acme/demo', number: 2, state: 'OPEN', title: 'Two' }, numbers: new Map([['f-roi', 6], ['f-effort', 4], ['f-score', 1.4], ['f-rank', 2]]) },
      { id: 'M3', issue: { repo: 'acme/demo', number: 3, state: 'CLOSED', title: 'Three' }, numbers: new Map() },
      { id: 'M4', issue: { repo: 'acme/demo', number: 4, state: 'OPEN', title: 'Four' }, numbers: new Map([['f-roi', 6], ['f-effort', 0], ['f-score', 9]]) },
      { id: 'M5', issue: { repo: 'acme/demo', number: 5, state: 'OPEN', title: 'Five' }, numbers: new Map([['f-score', 5]]) },
    ],
  };
  const org: FakeBoard = {
    projectId: 'PVT_org',
    fields: [],
    items: [
      { id: 'O1', issue: { repo: 'acme/demo', number: 1, state: 'OPEN', title: 'One' }, numbers: new Map() },
      { id: 'O2', issue: { repo: 'acme/demo', number: 2, state: 'OPEN', title: 'Two' }, numbers: new Map() },
      { id: 'O3', issue: { repo: 'acme/other', number: 9, state: 'OPEN', title: 'No metrics' }, numbers: new Map() },
    ],
  };
  const boards = new Map([[master.projectId, master], [org.projectId, org]]);
  const calls: string[] = [];
  let created = 0;

  const fetchImpl: TrackerFetchLike = async (_url, init) => {
    const body = JSON.parse(String(init?.body ?? '{}')) as { query?: string; variables?: Record<string, unknown> };
    const query = body.query ?? '';
    const variables = body.variables ?? {};
    const respond = (data: unknown) => ({ ok: true, status: 200, async text() { return JSON.stringify({ data }); } });

    if (query.includes('createProjectV2Field')) {
      const projectId = String(variables['projectId']);
      const board = boards.get(projectId)!;
      created += 1;
      const field: FakeField = { id: `f-created-${created}`, name: String(variables['name']), dataType: 'NUMBER' };
      board.fields.push(field);
      calls.push(`create:${projectId}`);
      return respond({ createProjectV2Field: { projectV2Field: field } });
    }
    if (query.includes('updateProjectV2Field')) {
      const fieldId = String(variables['fieldId']);
      for (const board of boards.values()) {
        const field = board.fields.find((f) => f.id === fieldId);
        if (!field) continue;
        field.name = String(variables['name']);
        calls.push(`rename:${fieldId}->${field.name}`);
        return respond({ updateProjectV2Field: { projectV2Field: field } });
      }
      return respond({ updateProjectV2Field: { projectV2Field: null } });
    }
    if (query.includes('updateProjectV2ItemFieldValue')) {
      const projectId = String(variables['projectId']);
      const board = boards.get(projectId)!;
      const item = board.items.find((entry) => entry.id === variables['itemId']);
      if (item) item.numbers.set(String(variables['fieldId']), Number(variables['number']));
      calls.push(`value:${projectId}:${String(variables['itemId'])}=${String(variables['number'])}`);
      return respond({ updateProjectV2ItemFieldValue: { projectV2Item: { id: String(variables['itemId']) } } });
    }
    if (query.includes('clearProjectV2ItemFieldValue')) {
      const projectId = String(variables['projectId']);
      const board = boards.get(projectId)!;
      const item = board.items.find((entry) => entry.id === variables['itemId']);
      item?.numbers.delete(String(variables['fieldId']));
      calls.push(`clear:${projectId}:${String(variables['itemId'])}`);
      return respond({ clearProjectV2ItemFieldValue: { projectV2Item: { id: String(variables['itemId']) } } });
    }

    const projectId = String(variables['projectId']);
    const board = boards.get(projectId);
    if (!board) return { ok: false, status: 404, async text() { return JSON.stringify({ errors: [{ message: 'not found' }] }); } };
    const fieldName = (id: string) => board.fields.find((field) => field.id === id)?.name ?? '';
    return {
      ok: true,
      status: 200,
      async text() {
        return JSON.stringify({
          data: {
            node: {
              id: projectId,
              fields: { nodes: board.fields },
              items: {
                pageInfo: { hasNextPage: false, endCursor: null },
                nodes: board.items.map((item) => ({
                  id: item.id,
                  content: {
                    number: item.issue.number, state: item.issue.state, title: item.issue.title,
                    repository: { nameWithOwner: item.issue.repo },
                  },
                  fieldValues: {
                    nodes: [...item.numbers.entries()].map(([fieldId, number]) => ({
                      number, field: { name: fieldName(fieldId) },
                    })),
                  },
                })),
              },
            },
          },
        });
      },
    };
  };

  return { boards, calls, fetchImpl };
}

describe('computed Priority Score policy and reconciliation', () => {
  it('should compute ROI / effort-days with rounding and reject missing or invalid inputs', () => {
    assert.deepEqual(computePriorityScore(6, 4), { ok: true, score: 1.5 });
    assert.deepEqual(computePriorityScore(6, 4.5), { ok: true, score: 1.33 });
    assert.deepEqual(computePriorityScore(7, 0.5, 0), { ok: true, score: 14 });
    assert.deepEqual(computePriorityScore(undefined, 1), { ok: false, reason: 'missing-roi' });
    assert.deepEqual(computePriorityScore(5, undefined), { ok: false, reason: 'missing-effort' });
    assert.deepEqual(computePriorityScore(5, 0), { ok: false, reason: 'invalid-effort' });
    assert.deepEqual(computePriorityScore(Number.NaN, 1), { ok: false, reason: 'invalid-roi' });
  });

  it('should resolve policy defaults/merge overrides and order candidates deterministically', () => {
    const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      ticketSync: { priorityScore: { fieldName: 'Impact', legacyFieldNames: ['Legacy'], decimals: 3, mode: 'warn' } },
    });
    const policy = resolvePriorityScorePolicy(merged.ticketSync.priorityScore);
    assert.equal(policy.fieldName, 'Impact');
    assert.equal(policy.mode, 'warn');
    assert.deepEqual(policy.legacyFieldNames, ['Legacy']);
    assert.equal(policy.decimals, 3);
    assert.equal(policy.roiFieldName, 'ROI');

    const ordered = orderByPriorityScore([
      { repo: 'acme/b', issueNumber: 2, score: 2, roi: 4, effortDays: 2 },
      { repo: 'acme/a', issueNumber: 1, score: 2, roi: 6, effortDays: 3 },
      { repo: 'acme/a', issueNumber: 3, score: 4, roi: 8, effortDays: 2 },
    ]);
    assert.deepEqual(ordered.map((row) => `${row.repo}#${row.issueNumber}`), ['acme/a#3', 'acme/a#1', 'acme/b#2']);
  });

  it('should dry-run report schema/value drift without mutations and apply idempotently across boards', async () => {
    const api = createFakeApi();
    const policy = resolvePriorityScorePolicy();

    const dry = await reconcilePriorityScore({
      projectIds: ['PVT_master', 'PVT_org'], policy, ownerLogins: [], dryRun: true, fetchImpl: api.fetchImpl,
    });
    assert.equal(dry.ok, false);
    assert.equal(dry.dryRun, true);
    assert.equal(dry.fieldsCreated, 0);
    assert.equal(dry.fieldsRenamed, 0);
    assert.equal(dry.valuesUpdated, 0);
    assert.equal(api.calls.length, 0);
    assert.ok(dry.drift.some((row) => row.kind === 'field-rename' && row.projectId === 'PVT_master'));
    assert.ok(dry.drift.some((row) => row.kind === 'field-create' && row.projectId === 'PVT_org'));
    assert.ok(dry.drift.some((row) => row.kind === 'score-value' && row.issueNumber === 2));
    assert.ok(dry.drift.some((row) => row.kind === 'invalid-source' && row.issueNumber === 4));
    assert.ok(dry.drift.some((row) => row.kind === 'score-value' && row.issueNumber === 5));
    assert.equal(dry.itemsMissingMetadata, 3);
    assert.match(formatPriorityScoreMarkdown(dry), /Priority Score Reconcile \(dry-run\)/);

    const applied = await reconcilePriorityScore({
      projectIds: ['PVT_master', 'PVT_org'], policy, ownerLogins: [], fetchImpl: api.fetchImpl,
    });
    assert.equal(applied.ok, false);
    assert.equal(applied.fieldsRenamed, 1);
    assert.equal(applied.fieldsCreated, 1);
    assert.equal(applied.valuesUpdated, 3);
    assert.equal(applied.valuesCleared, 1);
    assert.ok(api.calls.includes('rename:f-score->Priority Score'));
    assert.ok(api.calls.includes('create:PVT_org'));
    assert.equal(api.boards.get('PVT_master')?.items.find((i) => i.id === 'M2')?.numbers.get('f-score'), 1.5);
    assert.equal(api.boards.get('PVT_master')?.items.find((i) => i.id === 'M5')?.numbers.has('f-score'), false);
    const orgField = api.boards.get('PVT_org')?.fields.find((field) => field.name === 'Priority Score');
    assert.ok(orgField);
    assert.equal(api.boards.get('PVT_org')?.items.find((i) => i.id === 'O1')?.numbers.get(orgField.id), 14);

    const conflicts = applied.drift.filter((row) => row.kind === 'invalid-source');
    assert.equal(conflicts.length, 1);
    assert.equal(conflicts[0]?.issueNumber, 4);
  });

  it('should report rank advisories and no drift when score order matches Rank', async () => {
    const api = createFakeApi();
    const policy = resolvePriorityScorePolicy();

    await reconcilePriorityScore({ projectIds: ['PVT_master', 'PVT_org'], policy, fetchImpl: api.fetchImpl });
    api.boards.get('PVT_master')?.items.splice(3, 2);
    const clean = await reconcilePriorityScore({ projectIds: ['PVT_master', 'PVT_org'], policy, fetchImpl: api.fetchImpl });
    assert.equal(clean.ok, true);
    assert.equal(clean.changesDetected, 0);
    assert.equal(clean.rankAdvisories.length, 0);

    const item = api.boards.get('PVT_master')?.items.find((entry) => entry.id === 'M2');
    item?.numbers.set('f-rank', 1);
    const advisory = await reconcilePriorityScore({ projectIds: ['PVT_master', 'PVT_org'], policy, dryRun: true, fetchImpl: api.fetchImpl });
    assert.equal(advisory.rankAdvisories.length, 1);
    assert.equal(advisory.rankAdvisories[0]?.issueNumber, 2);
  });

  it('should enforce Priority Score drift via CLI config precedence and markdown output', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-score-'));
    fs.writeFileSync(path.join(dir, 'build-once-spa.config.json'), JSON.stringify({
      ticketSync: {
        projectBoard: { projectIds: ['PVT_master', 'PVT_org'], ownerLogins: [] },
        priorityScore: { mode: 'enforce', fieldName: 'Priority Score' },
      },
    }));
    const api = createFakeApi();
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) =>
      api.fetchImpl(String(url), init as never)) as typeof fetch;
    try {
      const res = await dispatchGovernanceCli([
        'reconcile-priority-score', '--dry-run', '--format', 'markdown',
      ], { cwd: dir });
      assert.equal(res.statusCode, 422);
      assert.match(res.rawText ?? '', /Priority Score Reconcile \(dry-run\)/);
      assert.match(res.rawText ?? '', /field-rename/);
      assert.equal(api.calls.length, 0);

      const scoped = await dispatchGovernanceCli([
        'reconcile-priority-score', '--dry-run', '--project-ids', 'PVT_master', '--format', 'json',
      ], { cwd: dir });
      assert.equal(scoped.statusCode, 422);
      assert.equal((scoped.body.data as { boardsScanned: number }).boardsScanned, 1);
    } finally {
      globalThis.fetch = originalFetch;
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
