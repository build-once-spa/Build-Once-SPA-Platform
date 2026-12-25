import {
  planDeliveryParity,
  resolveBoardSyncPolicy,
  type ResolvedBoardSyncPolicy,
} from './boardSyncPolicy.ts';
import { DELIVERY_LABEL_SPECS } from './deliveryTypes.ts';
import type { GitHubTokenProvider } from './githubAppAuth.ts';
import type { TrackerFetchLike } from './types.ts';

/** Drift kinds reported by delivery label/state/board parity reconciliation. */
export type DeliveryParityDriftKind = 'label' | 'issue-state' | 'board-status' | 'multiple-labels' | 'project-access';

/** One unresolved label, issue-state, or board Status parity drift row. */
export interface DeliveryParityDrift {
  readonly kind: DeliveryParityDriftKind;
  readonly repo: string;
  readonly issueNumber: number;
  readonly title?: string;
  readonly projectId?: string;
  readonly expected: string;
  readonly actual: string;
}

/** Options for scanning configured ProjectV2 boards and reconciling delivery parity. */
export interface ReconcileDeliveryParityOptions {
  readonly projectIds: readonly string[];
  readonly policy?: ResolvedBoardSyncPolicy;
  readonly dryRun?: boolean;
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly getToken?: GitHubTokenProvider;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

/** Summary returned by `reconcileDeliveryParity`. */
export interface ReconcileDeliveryParityReport {
  readonly ok: boolean;
  readonly dryRun: boolean;
  readonly boardsScanned: number;
  readonly itemsScanned: number;
  readonly issuesScanned: number;
  readonly changesDetected: number;
  readonly changesApplied: number;
  readonly labelsAdded: number;
  readonly issuesClosed: number;
  readonly issuesReopened: number;
  readonly boardItemsUpdated: number;
  readonly drift: readonly DeliveryParityDrift[];
}

interface BoardItemRef {
  readonly projectId: string;
  readonly itemId: string;
  readonly fieldId: string;
  readonly token?: string;
  readonly currentOptionId?: string;
  readonly currentOptionName?: string;
  readonly options: Map<string, string>;
}
interface IssueRecord {
  readonly repo: string;
  readonly issueNumber: number;
  readonly title: string;
  readonly state: string;
  readonly labels: readonly string[];
  readonly items: BoardItemRef[];
}
interface ProjectParityNode {
  readonly field?: { readonly id?: string; readonly options?: ReadonlyArray<{ readonly id?: string; readonly name?: string }> } | null;
  readonly items?: {
    readonly pageInfo?: { readonly hasNextPage?: boolean; readonly endCursor?: string | null };
    readonly nodes?: ReadonlyArray<{
      readonly id?: string;
      readonly statusValue?: { readonly optionId?: string; readonly name?: string } | null;
      readonly content?: {
        readonly number?: number;
        readonly state?: string;
        readonly title?: string;
        readonly repository?: { readonly nameWithOwner?: string };
        readonly labels?: { readonly nodes?: ReadonlyArray<{ readonly name?: string }> };
      } | null;
    } | null>;
  };
}
interface ParityGraphQlPayload {
  readonly data?: { readonly node?: ProjectParityNode | null };
  readonly errors?: ReadonlyArray<{ readonly message?: string; readonly type?: string }>;
}

const PARITY_QUERY =
  'query($projectId:ID!,$cursor:String){node(id:$projectId){... on ProjectV2{id field(name:"Status"){... on ProjectV2SingleSelectField{id options{id name}}} items(first:100,after:$cursor){pageInfo{hasNextPage endCursor} nodes{id statusValue:fieldValueByName(name:"Status"){... on ProjectV2ItemFieldSingleSelectValue{optionId name}} content{... on Issue{number state title repository{nameWithOwner} labels(first:30){nodes{name}}}}}}}}}';
const STATUS_MUTATION =
  'mutation($projectId:ID!,$itemId:ID!,$fieldId:ID!,$optionId:String!){updateProjectV2ItemFieldValue(input:{projectId:$projectId,itemId:$itemId,fieldId:$fieldId,value:{singleSelectOptionId:$optionId}}){projectV2Item{id}}}';

function resolveGraphqlUrl(options: ReconcileDeliveryParityOptions): string {
  if (options.graphqlUrl) return options.graphqlUrl;
  const base = (options.apiBaseUrl ?? 'https://api.github.com').replace(/\/+$/, '');
  return base.endsWith('/api/v3') ? `${base.slice(0, -3)}/graphql` : `${base}/graphql`;
}

/** Builds deduplicated token candidates from explicit/fallback tokens and per-owner App installation tokens. */
export async function resolveProjectBoardTokens(options: {
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly getToken?: GitHubTokenProvider;
  readonly ownerLogins?: readonly string[];
}): Promise<string[]> {
  const tokens: string[] = [];
  if (options.fallbackToken) tokens.push(options.fallbackToken);

  for (const owner of options.ownerLogins ?? []) {
    if (!options.getToken) continue;
    try {
      const minted = await options.getToken(owner);
      if (minted) tokens.push(minted);
    } catch (err) {
      void err;
    }
  }
  if (options.token) tokens.push(options.token);
  return [...new Set(tokens)];
}

async function graphQl(
  fetchImpl: TrackerFetchLike,
  url: string,
  token: string | undefined,
  timeoutMs: number,
  query: string,
  variables: Record<string, unknown>,
): Promise<{ readonly status: number; readonly payload: ParityGraphQlPayload }> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'build-once-spa-governance',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
  const res = await fetchImpl(url, {
    method: 'POST', headers, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  return { status: res.status, payload: text ? (JSON.parse(text) as ParityGraphQlPayload) : {} };
}

async function rest(
  fetchImpl: TrackerFetchLike,
  url: string,
  method: string,
  token: string | undefined,
  timeoutMs: number,
  body?: unknown,
): Promise<number> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'build-once-spa-governance',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
  };
  const res = await fetchImpl(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(timeoutMs) });
  return res.status;
}

function collectItems(records: Map<string, IssueRecord>, projectId: string, node: ProjectParityNode, token?: string): number {
  const field = node.field;
  if (!field?.id) return 0;
  const options = new Map((field.options ?? []).filter((o) => o.id && o.name).map((o) => [o.name!, o.id!] as const));
  let scanned = 0;

  for (const item of node.items?.nodes ?? []) {
    const content = item?.content;
    const repo = content?.repository?.nameWithOwner;

    if (!item?.id || !content?.number || !repo || !content.state) continue;
    scanned += 1;

    const key = `${repo}#${content.number}`;
    const record = records.get(key) ?? {
      repo, issueNumber: content.number, title: content.title ?? '', state: content.state,
      labels: (content.labels?.nodes ?? []).map((l) => l.name ?? '').filter(Boolean), items: [],
    };
    record.items.push({
      projectId, itemId: item.id, fieldId: field.id, token,
      currentOptionId: item.statusValue?.optionId, currentOptionName: item.statusValue?.name, options,
    });
    records.set(key, record);
  }
  return scanned;
}

async function scanProjects(
  options: ReconcileDeliveryParityOptions,
  fetchImpl: TrackerFetchLike,
  url: string,
  tokens: readonly string[],
  projectIds: readonly string[],
  targetProjects: readonly string[],
): Promise<{ readonly records: Map<string, IssueRecord>; readonly boardsScanned: number; readonly itemsScanned: number; readonly denied: readonly string[] }> {
  const timeoutMs = options.timeoutMs ?? 10_000;
  const records = new Map<string, IssueRecord>();
  const denied: string[] = [];
  let boardsScanned = 0;
  let itemsScanned = 0;

  for (const projectId of projectIds) {
    if (targetProjects.length > 0 && !targetProjects.includes(projectId)) continue;
    let done = false;

    for (const token of tokens.length > 0 ? tokens : [undefined]) {
      const first = await graphQl(fetchImpl, url, token, timeoutMs, PARITY_QUERY, { projectId, cursor: null });
      const node = first.payload.data?.node;

      if (first.status === 401 || first.status === 403 || (first.payload.errors?.length ?? 0) > 0 || !node?.field?.id) continue;

      boardsScanned += 1;
      itemsScanned += collectItems(records, projectId, node, token);
      let current = node;

      while (current.items?.pageInfo?.hasNextPage && current.items.pageInfo.endCursor) {
        const next = await graphQl(fetchImpl, url, token, timeoutMs, PARITY_QUERY, {
          projectId, cursor: current.items.pageInfo.endCursor,
        });
        const nextNode = next.payload.data?.node;

        if (next.status === 401 || next.status === 403 || (next.payload.errors?.length ?? 0) > 0 || !nextNode) break;
        itemsScanned += collectItems(records, projectId, nextNode, token);
        current = nextNode;
      }
      done = true;
      break;
    }
    if (!done) denied.push(projectId);
  }
  return { records, boardsScanned, itemsScanned, denied };
}

/** Reconciles delivery label ↔ issue state ↔ ProjectV2 Status parity across configured boards. */
export async function reconcileDeliveryParity(options: ReconcileDeliveryParityOptions): Promise<ReconcileDeliveryParityReport> {
  const policy = options.policy ?? resolveBoardSyncPolicy();
  const fetchImpl = options.fetchImpl ?? (globalThis.fetch as TrackerFetchLike);
  const url = resolveGraphqlUrl(options);
  const apiBase = (options.apiBaseUrl ?? 'https://api.github.com').replace(/\/+$/, '');
  const timeoutMs = options.timeoutMs ?? 10_000;
  const dryRun = Boolean(options.dryRun);

  const tokens = await resolveProjectBoardTokens({ ...options, ownerLogins: policy.ownerLogins });
  const targetProjects = options.projectIds.length > 0 ? options.projectIds : policy.projectIds;
  const scan = await scanProjects(options, fetchImpl, url, tokens, [...new Set([...targetProjects, ...policy.projectIds])], targetProjects);

  const drift: DeliveryParityDrift[] = scan.denied.map((projectId) => ({
    kind: 'project-access', repo: '(project)', issueNumber: 0, projectId,
    expected: 'Projects v2 read/write access', actual: 'access denied or missing Status field',
  }));

  let changesDetected = drift.length;
  let changesApplied = 0;
  let labelsAdded = 0;
  let issuesClosed = 0;
  let issuesReopened = 0;
  let boardItemsUpdated = 0;

  const repoTokenCache = new Map<string, string | undefined>();

  const repoToken = async (repo: string): Promise<string | undefined> => {
    if (repoTokenCache.has(repo)) return repoTokenCache.get(repo);
    let token = options.fallbackToken ?? options.token;
    if (options.getToken) {
      try {
        token = await options.getToken(repo);
      } catch (err) {
        void err;
      }
    }
    repoTokenCache.set(repo, token);
    return token;
  };

  for (const issue of scan.records.values()) {
    const plan = planDeliveryParity({ state: issue.state, labels: issue.labels }, policy);
    if (plan.ambiguous) {
      changesDetected += 1;
      drift.push({
        kind: 'multiple-labels', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title,
        expected: 'exactly one delivery:* label', actual: plan.deliveryLabels.join(', '),
      });
      continue;
    }

    const token = await repoToken(issue.repo);
    const repoBase = `${apiBase}/repos/${issue.repo}`;

    if (plan.labelToAdd && !issue.labels.includes(plan.labelToAdd)) {
      changesDetected += 1;
      if (dryRun) {
        drift.push({ kind: 'label', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: plan.labelToAdd, actual: 'missing' });
      } else {
        const ensure = await rest(fetchImpl, `${repoBase}/labels`, 'POST', token, timeoutMs, DELIVERY_LABEL_SPECS[plan.labelToAdd]);
        const added = ensure === 201 || ensure === 422
          ? await rest(fetchImpl, `${repoBase}/issues/${issue.issueNumber}/labels`, 'POST', token, timeoutMs, { labels: [plan.labelToAdd] })
          : ensure;
        if (added >= 200 && added < 300) labelsAdded += 1;
        else drift.push({ kind: 'label', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: plan.labelToAdd, actual: `mutation failed (HTTP ${added})` });
      }
    }

    if (plan.issueStateDrift && policy.enforceIssueState) {
      changesDetected += 1;
      if (dryRun) {
        drift.push({ kind: 'issue-state', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: plan.targetIssueState, actual: issue.state.toLowerCase() });
      } else {
        const status = await rest(fetchImpl, `${repoBase}/issues/${issue.issueNumber}`, 'PATCH', token, timeoutMs, { state: plan.targetIssueState });
        if (status >= 200 && status < 300) {
          if (plan.targetIssueState === 'closed') issuesClosed += 1;
          else issuesReopened += 1;
        } else {
          drift.push({ kind: 'issue-state', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, expected: plan.targetIssueState, actual: `mutation failed (HTTP ${status})` });
        }
      }
    }

    for (const item of issue.items) {
      const expected = plan.targetColumn ?? policy.backlogStatus;
      const optionId = item.options.get(expected);
      if (!optionId) {
        changesDetected += 1;
        drift.push({ kind: 'board-status', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, projectId: item.projectId, expected, actual: 'Status option not found' });
        continue;
      }
      if (item.currentOptionId === optionId) continue;

      changesDetected += 1;
      const actualName = item.currentOptionName ?? item.currentOptionId ?? 'none';
      if (dryRun) {
        drift.push({ kind: 'board-status', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, projectId: item.projectId, expected, actual: actualName });
      } else {
        const result = await graphQl(fetchImpl, url, item.token, timeoutMs, STATUS_MUTATION, {
          projectId: item.projectId, itemId: item.itemId, fieldId: item.fieldId, optionId,
        });
        if (result.status >= 200 && result.status < 300 && (result.payload.errors?.length ?? 0) === 0) boardItemsUpdated += 1;
        else drift.push({ kind: 'board-status', repo: issue.repo, issueNumber: issue.issueNumber, title: issue.title, projectId: item.projectId, expected, actual: `mutation failed (HTTP ${result.status})` });
      }
    }
  }

  changesApplied = labelsAdded + issuesClosed + issuesReopened + boardItemsUpdated;
  return {
    ok: drift.length === 0,
    dryRun,
    boardsScanned: scan.boardsScanned,
    itemsScanned: scan.itemsScanned,
    issuesScanned: scan.records.size,
    changesDetected,
    changesApplied,
    labelsAdded,
    issuesClosed,
    issuesReopened,
    boardItemsUpdated,
    drift,
  };
}

/** Formats a delivery parity report as concise Markdown for CI summaries. */
export function formatDeliveryParityMarkdown(report: ReconcileDeliveryParityReport): string {
  const icon = report.ok ? '✅' : '⚠️';
  const lines = [
    `## ${icon} Delivery Parity Reconcile (${report.dryRun ? 'dry-run' : 'applied'})`,
    '',
    `- **Boards:** ${report.boardsScanned} · **Items:** ${report.itemsScanned} · **Issues:** ${report.issuesScanned}`,
    `- **Changes:** detected ${report.changesDetected}, applied ${report.changesApplied} (labels +${report.labelsAdded}, closed ${report.issuesClosed}, reopened ${report.issuesReopened}, board ${report.boardItemsUpdated})`,
  ];

  if (report.drift.length > 0) {
    lines.push('', '### Unresolved Drift', '');
    for (const item of report.drift) {
      const where = item.projectId ? ` [${item.projectId}]` : '';
      lines.push(`- **[${item.kind}]** \`${item.repo}#${item.issueNumber}\`${where} — expected ${item.expected}, actual ${item.actual}`);
    }
  }
  return lines.join('\n');
}
