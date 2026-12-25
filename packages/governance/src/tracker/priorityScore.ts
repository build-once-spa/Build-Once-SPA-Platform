import { resolveProjectBoardTokens } from './deliveryParity.ts';
import {
  computePriorityScore,
  orderByPriorityScore,
  resolvePriorityScorePolicy,
  type PriorityScoreOrderCandidate,
  type ResolvedPriorityScorePolicy,
} from './priorityScorePolicy.ts';
import type { GitHubTokenProvider } from './githubAppAuth.ts';
import type { TrackerFetchLike } from './types.ts';

/** Drift kinds reported by computed Priority Score reconciliation. */
export type PriorityScoreDriftKind =
  | 'field-create'
  | 'field-rename'
  | 'field-type'
  | 'score-value'
  | 'invalid-source'
  | 'source-conflict'
  | 'project-access'
  | 'mutation-failed';

/** One schema or score-value drift row reported by Priority Score reconciliation. */
export interface PriorityScoreDrift {
  readonly kind: PriorityScoreDriftKind;
  readonly projectId: string;
  readonly repo?: string;
  readonly issueNumber?: number;
  readonly title?: string;
  readonly expected: string;
  readonly actual: string;
}

/** Missing-metadata sample showing which canonical inputs were absent (never fabricated). */
export interface PriorityScoreMissingSample {
  readonly repo: string;
  readonly issueNumber: number;
  readonly title?: string;
  readonly missing: readonly string[];
}

/** Advisory row showing where Rank differs from the default Priority Score order. */
export interface PriorityScoreRankAdvisory {
  readonly repo: string;
  readonly issueNumber: number;
  readonly currentRank?: number;
  readonly recommendedRank: number;
  readonly score: number;
}

/** Options for scanning configured ProjectV2 boards and reconciling computed Priority Scores. */
export interface ReconcilePriorityScoreOptions {
  readonly projectIds: readonly string[];
  readonly policy?: ResolvedPriorityScorePolicy;
  readonly ownerLogins?: readonly string[];
  readonly dryRun?: boolean;
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly getToken?: GitHubTokenProvider;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

/** Summary returned by `reconcilePriorityScore`. */
export interface ReconcilePriorityScoreReport {
  readonly ok: boolean;
  readonly dryRun: boolean;
  readonly boardsScanned: number;
  readonly itemsScanned: number;
  readonly issuesScanned: number;
  readonly fieldsCreated: number;
  readonly fieldsRenamed: number;
  readonly valuesUpdated: number;
  readonly valuesCleared: number;
  readonly changesDetected: number;
  readonly changesApplied: number;
  readonly itemsMissingMetadata: number;
  readonly missingMetadataSamples: readonly PriorityScoreMissingSample[];
  readonly rankAdvisories: readonly PriorityScoreRankAdvisory[];
  readonly drift: readonly PriorityScoreDrift[];
}

interface ProjectFieldNode {
  readonly id?: string;
  readonly name?: string;
  readonly dataType?: string;
}
interface ProjectItemNode {
  readonly id?: string;
  readonly content?: {
    readonly number?: number;
    readonly state?: string;
    readonly title?: string;
    readonly repository?: { readonly nameWithOwner?: string };
  } | null;
  readonly fieldValues?: {
    readonly nodes?: ReadonlyArray<{
      readonly number?: number | null;
      readonly field?: { readonly name?: string } | null;
    } | null>;
  };
}
interface ProjectBoardNode {
  readonly fields?: { readonly nodes?: readonly ProjectFieldNode[] };
  readonly items?: {
    readonly pageInfo?: { readonly hasNextPage?: boolean; readonly endCursor?: string | null };
    readonly nodes?: readonly ProjectItemNode[];
  };
}
interface PriorityGraphQlPayload {
  readonly data?: {
    readonly node?: ProjectBoardNode | null;
    readonly updateProjectV2Field?: { readonly projectV2Field?: ProjectFieldNode | null } | null;
    readonly createProjectV2Field?: { readonly projectV2Field?: ProjectFieldNode | null } | null;
    readonly updateProjectV2ItemFieldValue?: { readonly projectV2Item?: { readonly id?: string } | null } | null;
    readonly clearProjectV2ItemFieldValue?: { readonly projectV2Item?: { readonly id?: string } | null } | null;
  };
  readonly errors?: ReadonlyArray<{ readonly message?: string; readonly type?: string }>;
}

interface BoardItem {
  readonly projectId: string;
  readonly itemId: string;
  readonly repo: string;
  readonly issueNumber: number;
  readonly state: string;
  readonly title: string;
  readonly numbers: ReadonlyMap<string, number>;
}
interface BoardSnapshot {
  readonly projectId: string;
  readonly token?: string;
  readonly fields: readonly ProjectFieldNode[];
  readonly items: readonly BoardItem[];
}
interface MetricRecord {
  roi?: number;
  effort?: number;
  conflict: boolean;
}

const BOARD_QUERY =
  'query($projectId:ID!,$cursor:String){node(id:$projectId){... on ProjectV2{id fields(first:100){nodes{... on ProjectV2FieldCommon{id name dataType}}} items(first:100,after:$cursor){pageInfo{hasNextPage endCursor} nodes{id content{... on Issue{number state title repository{nameWithOwner}}} fieldValues(first:60){nodes{... on ProjectV2ItemFieldNumberValue{number field{... on ProjectV2FieldCommon{name}}}}}}}}}}';
const RENAME_FIELD_MUTATION =
  'mutation($fieldId:ID!,$name:String!){updateProjectV2Field(input:{fieldId:$fieldId,name:$name}){projectV2Field{... on ProjectV2FieldCommon{id name dataType}}}}';
const CREATE_FIELD_MUTATION =
  'mutation($projectId:ID!,$name:String!){createProjectV2Field(input:{projectId:$projectId,dataType:NUMBER,name:$name}){projectV2Field{... on ProjectV2FieldCommon{id name dataType}}}}';
const UPDATE_NUMBER_MUTATION =
  'mutation($projectId:ID!,$itemId:ID!,$fieldId:ID!,$number:Float!){updateProjectV2ItemFieldValue(input:{projectId:$projectId,itemId:$itemId,fieldId:$fieldId,value:{number:$number}}){projectV2Item{id}}}';
const CLEAR_FIELD_MUTATION =
  'mutation($projectId:ID!,$itemId:ID!,$fieldId:ID!){clearProjectV2ItemFieldValue(input:{projectId:$projectId,itemId:$itemId,fieldId:$fieldId}){projectV2Item{id}}}';

function resolveGraphqlUrl(options: ReconcilePriorityScoreOptions): string {
  if (options.graphqlUrl) return options.graphqlUrl;
  const base = (options.apiBaseUrl ?? 'https://api.github.com').replace(/\/+$/, '');
  return base.endsWith('/api/v3') ? `${base.slice(0, -3)}/graphql` : `${base}/graphql`;
}

async function graphQl(
  fetchImpl: TrackerFetchLike,
  url: string,
  token: string | undefined,
  timeoutMs: number,
  query: string,
  variables: Record<string, unknown>,
): Promise<{ readonly status: number; readonly payload: PriorityGraphQlPayload }> {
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
  return { status: res.status, payload: text ? (JSON.parse(text) as PriorityGraphQlPayload) : {} };
}

function hasErrors(payload: PriorityGraphQlPayload): boolean {
  return (payload.errors?.length ?? 0) > 0;
}

function parseBoardItems(projectId: string, nodes: readonly ProjectItemNode[]): readonly BoardItem[] {
  const items: BoardItem[] = [];

  for (const item of nodes) {
    const content = item?.content;
    const repo = content?.repository?.nameWithOwner;

    if (!item?.id || !content?.number || !repo) continue;
    const numbers = new Map<string, number>();

    for (const value of item.fieldValues?.nodes ?? []) {
      const name = value?.field?.name;
      if (name && typeof value?.number === 'number' && Number.isFinite(value.number)) numbers.set(name, value.number);
    }
    items.push({
      projectId, itemId: item.id, repo, issueNumber: content.number,
      state: content.state ?? 'OPEN', title: content.title ?? '', numbers,
    });
  }
  return items;
}

async function scanBoard(
  options: ReconcilePriorityScoreOptions,
  fetchImpl: TrackerFetchLike,
  url: string,
  tokens: readonly string[],
  projectId: string,
): Promise<{ readonly board?: BoardSnapshot; readonly itemsScanned: number }> {
  const timeoutMs = options.timeoutMs ?? 10_000;

  for (const token of tokens.length > 0 ? tokens : [undefined]) {
    const first = await graphQl(fetchImpl, url, token, timeoutMs, BOARD_QUERY, { projectId, cursor: null });
    const node = first.payload.data?.node;

    if (first.status === 401 || first.status === 403 || hasErrors(first.payload) || !node) continue;
    const fields = node.fields?.nodes ?? [];
    const items: BoardItem[] = [];
    let scanned = 0;
    let current: ProjectBoardNode | undefined = node;

    for (let page = 0; page < 50 && current; page += 1) {
      const parsedItems = parseBoardItems(projectId, current.items?.nodes ?? []);
      items.push(...parsedItems);
      scanned += parsedItems.length;
      const pageInfo = current.items?.pageInfo;

      if (pageInfo?.hasNextPage && pageInfo.endCursor) {
        const next = await graphQl(fetchImpl, url, token, timeoutMs, BOARD_QUERY, {
          projectId, cursor: pageInfo.endCursor,
        });
        if (next.status === 401 || next.status === 403 || hasErrors(next.payload) || !next.payload.data?.node) break;
        current = next.payload.data.node;
      } else {
        break;
      }
    }
    return { board: { projectId, token, fields, items }, itemsScanned: scanned };
  }
  return { itemsScanned: 0 };
}

function recordMetric(
  metrics: Map<string, MetricRecord>,
  key: string,
  roi: number | undefined,
  effort: number | undefined,
): void {
  const record = metrics.get(key) ?? { conflict: false };

  if (roi !== undefined) {
    if (record.roi !== undefined && record.roi !== roi) record.conflict = true;
    else record.roi = roi;
  }
  if (effort !== undefined) {
    if (record.effort !== undefined && record.effort !== effort) record.conflict = true;
    else record.effort = effort;
  }
  metrics.set(key, record);
}

function collectMetrics(boards: readonly BoardSnapshot[], policy: ResolvedPriorityScorePolicy): Map<string, MetricRecord> {
  const metrics = new Map<string, MetricRecord>();

  for (const board of boards) {
    for (const item of board.items) {
      const key = `${item.repo}#${item.issueNumber}`;
      recordMetric(metrics, key, item.numbers.get(policy.roiFieldName), item.numbers.get(policy.effortFieldName));
    }
  }
  return metrics;
}

interface EnsureFieldState {
  readonly drift: PriorityScoreDrift[];
  fieldsCreated: number;
  fieldsRenamed: number;
}

async function ensureScoreField(
  fetchImpl: TrackerFetchLike,
  url: string,
  board: BoardSnapshot,
  policy: ResolvedPriorityScorePolicy,
  state: EnsureFieldState,
  dryRun: boolean,
  timeoutMs: number,
): Promise<string | undefined> {
  const existing = board.fields.find((field) => field.name === policy.fieldName);

  if (existing?.id) {
    if (existing.dataType === 'NUMBER') return existing.id;
    state.drift.push({
      kind: 'field-type', projectId: board.projectId, expected: `${policy.fieldName} NUMBER`,
      actual: `${existing.name ?? policy.fieldName} ${existing.dataType ?? 'unknown'}`,
    });
    return undefined;
  }

  const legacy = board.fields.find(
    (field) => field.id && field.name && policy.legacyFieldNames.includes(field.name),
  );
  if (legacy?.id) {
    if (legacy.dataType !== 'NUMBER') {
      state.drift.push({
        kind: 'field-type', projectId: board.projectId, expected: `${policy.fieldName} NUMBER`,
        actual: `${legacy.name ?? 'legacy'} ${legacy.dataType ?? 'unknown'}`,
      });
      return undefined;
    }
    if (dryRun) {
      state.drift.push({
        kind: 'field-rename', projectId: board.projectId, expected: policy.fieldName,
        actual: `${legacy.name} (legacy NUMBER field)`,
      });
      return legacy.id;
    }

    const renamed = await graphQl(fetchImpl, url, board.token, timeoutMs, RENAME_FIELD_MUTATION, {
      fieldId: legacy.id, name: policy.fieldName,
    });

    if (renamed.status >= 200 && renamed.status < 300 && !hasErrors(renamed.payload)) {
      state.fieldsRenamed += 1;
      return legacy.id;
    }

    state.drift.push({
      kind: 'mutation-failed', projectId: board.projectId, expected: `rename ${legacy.name} -> ${policy.fieldName}`,
      actual: `mutation failed (HTTP ${renamed.status})`,
    });
    return undefined;
  }

  if (dryRun) {
    state.drift.push({
      kind: 'field-create', projectId: board.projectId, expected: policy.fieldName, actual: 'missing',
    });
    return undefined;
  }
  const created = await graphQl(fetchImpl, url, board.token, timeoutMs, CREATE_FIELD_MUTATION, {
    projectId: board.projectId, name: policy.fieldName,
  });
  const createdField = created.payload.data?.createProjectV2Field?.projectV2Field;

  if (created.status >= 200 && created.status < 300 && !hasErrors(created.payload) && createdField?.id) {
    state.fieldsCreated += 1;
    return createdField.id;
  }
  state.drift.push({
    kind: 'mutation-failed', projectId: board.projectId, expected: `create ${policy.fieldName} NUMBER`,
    actual: `mutation failed (HTTP ${created.status})`,
  });
  return undefined;
}

interface ItemState {
  readonly drift: PriorityScoreDrift[];
  readonly missing: Map<string, PriorityScoreMissingSample>;
  readonly dryRun: boolean;
  readonly timeoutMs: number;
  valuesUpdated: number;
  valuesCleared: number;
}

async function clearScoreField(
  fetchImpl: TrackerFetchLike,
  url: string,
  board: BoardSnapshot,
  item: BoardItem,
  fieldId: string,
  state: ItemState,
): Promise<boolean> {
  const cleared = await graphQl(fetchImpl, url, board.token, state.timeoutMs, CLEAR_FIELD_MUTATION, {
    projectId: board.projectId, itemId: item.itemId, fieldId,
  });
  const ok = cleared.status >= 200 && cleared.status < 300 && !hasErrors(cleared.payload);
  if (ok) state.valuesCleared += 1;
  return ok;
}

async function reconcileBoardItems(
  fetchImpl: TrackerFetchLike,
  url: string,
  board: BoardSnapshot,
  fieldId: string | undefined,
  metrics: ReadonlyMap<string, MetricRecord>,
  policy: ResolvedPriorityScorePolicy,
  state: ItemState,
): Promise<void> {
  for (const item of board.items) {
    const key = `${item.repo}#${item.issueNumber}`;
    const current = item.numbers.get(policy.fieldName)
      ?? policy.legacyFieldNames.map((name) => item.numbers.get(name)).find((value) => value !== undefined);
    const metric = metrics.get(key);
    const missing: string[] = [];

    if (metric?.conflict) {
      state.drift.push({
        kind: 'source-conflict', projectId: board.projectId, repo: item.repo, issueNumber: item.issueNumber,
        title: item.title, expected: 'single ROI/Effort Points value', actual: 'conflicting board values',
      });
      continue;
    }
    if (metric?.roi === undefined) missing.push(policy.roiFieldName);
    if (metric?.effort === undefined) missing.push(policy.effortFieldName);

    if (missing.length > 0) {
      if (!state.missing.has(key)) state.missing.set(key, { repo: item.repo, issueNumber: item.issueNumber, title: item.title, missing });
      if (current === undefined) continue;
      if (item.state.toUpperCase() === 'CLOSED') continue;
      if (fieldId && !state.dryRun && await clearScoreField(fetchImpl, url, board, item, fieldId, state)) continue;
      state.drift.push({
        kind: 'score-value', projectId: board.projectId, repo: item.repo, issueNumber: item.issueNumber,
        title: item.title, expected: `unscored (missing ${missing.join(', ')})`, actual: String(current),
      });
      continue;
    }

    const computed = computePriorityScore(metric?.roi, metric?.effort, policy.decimals);
    if (!computed.ok) {
      state.drift.push({
        kind: 'invalid-source', projectId: board.projectId, repo: item.repo, issueNumber: item.issueNumber,
        title: item.title, expected: 'ROI / positive effort-days',
        actual: `ROI=${metric?.roi}, Effort=${metric?.effort}`,
      });
      continue;
    }

    const expected = computed.score;
    if (current !== undefined && Math.abs(current - expected) <= 1e-6) continue;
    if (state.dryRun) {
      state.drift.push({
        kind: 'score-value', projectId: board.projectId, repo: item.repo, issueNumber: item.issueNumber,
        title: item.title, expected: String(expected), actual: current === undefined ? 'missing' : String(current),
      });
      continue;
    }
    if (!fieldId) continue;

    const updated = await graphQl(fetchImpl, url, board.token, state.timeoutMs, UPDATE_NUMBER_MUTATION, {
      projectId: board.projectId, itemId: item.itemId, fieldId, number: expected,
    });
    if (updated.status >= 200 && updated.status < 300 && !hasErrors(updated.payload)) {
      state.valuesUpdated += 1;
    } else {
      state.drift.push({
        kind: 'mutation-failed', projectId: board.projectId, repo: item.repo, issueNumber: item.issueNumber,
        title: item.title, expected: String(expected), actual: `mutation failed (HTTP ${updated.status})`,
      });
    }
  }
}

function collectRankAdvisories(
  boards: readonly BoardSnapshot[],
  metrics: ReadonlyMap<string, MetricRecord>,
  policy: ResolvedPriorityScorePolicy,
): readonly PriorityScoreRankAdvisory[] {
  if (!policy.reportRankAdvisory) return [];
  const candidates: Array<PriorityScoreOrderCandidate & { currentRank?: number }> = [];
  const seen = new Set<string>();

  for (const board of boards) {
    for (const item of board.items) {
      const key = `${item.repo}#${item.issueNumber}`;
      if (seen.has(key) || item.state.toUpperCase() === 'CLOSED') continue;
      const rank = item.numbers.get('Rank');
      const metric = metrics.get(key);

      if (rank === undefined && metric === undefined) continue;
      if (metric?.conflict || metric?.roi === undefined || metric?.effort === undefined) continue;
      const computed = computePriorityScore(metric.roi, metric.effort, policy.decimals);
      if (!computed.ok) continue;
      seen.add(key);
      candidates.push({
        repo: item.repo, issueNumber: item.issueNumber, score: computed.score,
        roi: metric.roi, effortDays: metric.effort, ...(rank !== undefined ? { currentRank: rank } : {}),
      });
    }
  }

  return orderByPriorityScore(candidates)
    .map((candidate, index) => ({
      repo: candidate.repo, issueNumber: candidate.issueNumber, recommendedRank: index + 1,
      score: candidate.score, ...(candidate.currentRank !== undefined ? { currentRank: candidate.currentRank } : {}),
    }))
    .filter((row) => row.currentRank !== undefined && row.currentRank !== row.recommendedRank);
}

/** Reconciles the computed Priority Score field, values, and advisory default order across configured boards. */
export async function reconcilePriorityScore(
  options: ReconcilePriorityScoreOptions,
): Promise<ReconcilePriorityScoreReport> {
  const policy = options.policy ?? resolvePriorityScorePolicy();
  const fetchImpl = options.fetchImpl ?? (globalThis.fetch as TrackerFetchLike);
  const url = resolveGraphqlUrl(options);
  const timeoutMs = options.timeoutMs ?? 10_000;
  const dryRun = Boolean(options.dryRun);
  const tokens = await resolveProjectBoardTokens({
    token: options.token, fallbackToken: options.fallbackToken, getToken: options.getToken,
    ownerLogins: options.ownerLogins ?? [],
  });

  const boards: BoardSnapshot[] = [];
  const drift: PriorityScoreDrift[] = [];
  let itemsScanned = 0;

  for (const projectId of [...new Set(options.projectIds.map((id) => id.trim()).filter(Boolean))]) {
    const scanned = await scanBoard(options, fetchImpl, url, tokens, projectId);
    itemsScanned += scanned.itemsScanned;

    if (!scanned.board) {
      drift.push({
        kind: 'project-access', projectId,
        expected: 'Projects v2 read/write access with ROI/Effort fields', actual: 'access denied or missing board',
      });
      continue;
    }
    boards.push(scanned.board);
  }

  const metrics = collectMetrics(boards, policy);
  const fieldState: EnsureFieldState = { drift, fieldsCreated: 0, fieldsRenamed: 0 };
  const itemState: ItemState = {
    drift, missing: new Map<string, PriorityScoreMissingSample>(), dryRun, timeoutMs,
    valuesUpdated: 0, valuesCleared: 0,
  };

  for (const board of boards) {
    const fieldId = await ensureScoreField(fetchImpl, url, board, policy, fieldState, dryRun, timeoutMs);
    await reconcileBoardItems(fetchImpl, url, board, fieldId, metrics, policy, itemState);
  }

  const rankAdvisories = collectRankAdvisories(boards, metrics, policy);
  const missingMetadataSamples = [...itemState.missing.values()].slice(0, 20);
  const changesDetected = drift.length;
  const changesApplied = fieldState.fieldsCreated + fieldState.fieldsRenamed
    + itemState.valuesUpdated + itemState.valuesCleared;
  const uniqueIssues = new Set(boards.flatMap((board) => board.items.map((item) => `${item.repo}#${item.issueNumber}`)));

  return {
    ok: drift.length === 0,
    dryRun,
    boardsScanned: boards.length,
    itemsScanned,
    issuesScanned: uniqueIssues.size,
    fieldsCreated: fieldState.fieldsCreated,
    fieldsRenamed: fieldState.fieldsRenamed,
    valuesUpdated: itemState.valuesUpdated,
    valuesCleared: itemState.valuesCleared,
    changesDetected,
    changesApplied,
    itemsMissingMetadata: itemState.missing.size,
    missingMetadataSamples,
    rankAdvisories,
    drift,
  };
}

/** Formats a Priority Score reconciliation report as concise Markdown for CI summaries. */
export function formatPriorityScoreMarkdown(report: ReconcilePriorityScoreReport): string {
  const icon = report.ok ? '✅' : '⚠️';
  const lines = [
    `## ${icon} Priority Score Reconcile (${report.dryRun ? 'dry-run' : 'applied'})`,
    '',
    `- **Boards:** ${report.boardsScanned} · **Items:** ${report.itemsScanned} · **Issues:** ${report.issuesScanned}`,
    `- **Schema/values:** fields +${report.fieldsCreated} / renamed ${report.fieldsRenamed} · values updated ${report.valuesUpdated} / cleared ${report.valuesCleared}`,
    `- **Drift:** detected ${report.changesDetected}, applied ${report.changesApplied} · missing metadata ${report.itemsMissingMetadata} issue(s) · rank advisories ${report.rankAdvisories.length}`,
  ];

  if (report.drift.length > 0) {
    lines.push('', '### Unresolved Drift', '');
    for (const item of report.drift.slice(0, 25)) {
      const issue = item.repo ? ` \`${item.repo}#${item.issueNumber}\`` : '';
      lines.push(`- **[${item.kind}]**${issue} [${item.projectId}] — expected ${item.expected}, actual ${item.actual}`);
    }
    if (report.drift.length > 25) lines.push(`- … and ${report.drift.length - 25} more drift row(s) (use --format json)`);
  }
  if (report.rankAdvisories.length > 0) {
    lines.push('', '### Default-Order Rank Advisories (optional when alternative metrics fit)', '');
    for (const row of report.rankAdvisories.slice(0, 10)) {
      lines.push(`- \`${row.repo}#${row.issueNumber}\` score ${row.score} → recommended rank ${row.recommendedRank}, current ${row.currentRank}`);
    }
    if (report.rankAdvisories.length > 10) lines.push(`- … and ${report.rankAdvisories.length - 10} more advisory row(s)`);
  }
  return lines.join('\n');
}
