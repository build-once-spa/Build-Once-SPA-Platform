import { planDeliveryParity, resolveBoardSyncPolicy } from './boardSyncPolicy.ts';
import type { ResolvedBoardSyncPolicy } from './boardSyncPolicy.ts';
import type { TrackerFetchLike } from './types.ts';

/** Optional filter narrowing direct ProjectV2 reconciliation to one `owner/repo#num` card. */
export interface SingleIssueBoardFilter {
  readonly slug: string;
  readonly targetColumn: string;
}

/** Options accepted by `reconcileProjectV2BoardsById`. */
export interface ReconcileProjectV2BoardsOptions {
  readonly projectIds: readonly string[];
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly tokenCandidates?: readonly string[];
  readonly policy?: ResolvedBoardSyncPolicy;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
  readonly dryRun?: boolean;
  readonly onlyIssueFilter?: SingleIssueBoardFilter;
}

/** Aggregated result returned by `reconcileProjectV2BoardsById`. */
export interface ReconcileProjectV2BoardsResult {
  readonly boardsScanned: number;
  readonly itemsScanned: number;
  readonly itemsUpdated: number;
  readonly skippedProjects?: readonly string[];
  readonly skippedReason?: string;
}

interface DirectProjectNode {
  readonly id?: string;
  readonly field?: { readonly id?: string; readonly options?: ReadonlyArray<{ readonly id?: string; readonly name?: string }> } | null;
  readonly items?: {
    readonly pageInfo?: { readonly hasNextPage?: boolean; readonly endCursor?: string | null };
    readonly nodes?: ReadonlyArray<{
      readonly id?: string;
      readonly statusValue?: { readonly optionId?: string } | null;
      readonly content?: {
        readonly number?: number;
        readonly state?: string;
        readonly repository?: { readonly nameWithOwner?: string };
        readonly labels?: { readonly nodes?: ReadonlyArray<{ readonly name?: string }> };
      } | null;
    } | null>;
  };
}

interface DirectGraphQlPayload {
  readonly data?: { readonly node?: DirectProjectNode | null };
  readonly errors?: ReadonlyArray<{ readonly type?: string; readonly message?: string }>;
}

const DIRECT_BOARD_QUERY =
  'query($projectId:ID!,$cursor:String){node(id:$projectId){... on ProjectV2{id field(name:"Status"){... on ProjectV2SingleSelectField{id options{id name}}} items(first:100,after:$cursor){pageInfo{hasNextPage endCursor} nodes{id statusValue:fieldValueByName(name:"Status"){... on ProjectV2ItemFieldSingleSelectValue{optionId}} content{... on Issue{number state repository{nameWithOwner} labels(first:15){nodes{name}}}}}}}}}';

const UPDATE_FIELD_MUTATION =
  'mutation($projectId:ID!,$itemId:ID!,$fieldId:ID!,$optionId:String!){updateProjectV2ItemFieldValue(input:{projectId:$projectId,itemId:$itemId,fieldId:$fieldId,value:{singleSelectOptionId:$optionId}}){projectV2Item{id}}}';

function resolveGraphqlUrl(options: ReconcileProjectV2BoardsOptions): string {
  if (options.graphqlUrl) return options.graphqlUrl;
  const base = (options.apiBaseUrl ?? 'https://api.github.com').replace(/\/+$/, '');
  return base.endsWith('/api/v3') ? `${base.slice(0, -3)}/graphql` : `${base}/graphql`;
}

async function runGraphQl(
  fetchImpl: TrackerFetchLike,
  url: string,
  token: string | undefined,
  timeoutMs: number,
  query: string,
  variables: Record<string, unknown>,
): Promise<{ readonly status: number; readonly payload: DirectGraphQlPayload }> {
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
  return { status: res.status, payload: text ? (JSON.parse(text) as DirectGraphQlPayload) : {} };
}

function hasProjectErrors(payload: DirectGraphQlPayload): boolean {
  return (payload.errors?.length ?? 0) > 0;
}

function deriveTargetColumn(
  state: string | undefined,
  labels: readonly string[],
  policy: ResolvedBoardSyncPolicy,
  onlyIssueFilter?: SingleIssueBoardFilter,
): string | undefined {
  if (onlyIssueFilter) return onlyIssueFilter.targetColumn;
  const plan = planDeliveryParity({ state: state ?? 'OPEN', labels }, policy);
  return plan.ambiguous ? undefined : plan.targetColumn;
}

/** Reconciles GitHub Projects v2 cards directly by ProjectV2 node ID (handles cross-owner personal/org boards). */
export async function reconcileProjectV2BoardsById(
  options: ReconcileProjectV2BoardsOptions,
): Promise<ReconcileProjectV2BoardsResult> {
  const fetchImpl = options.fetchImpl ?? (globalThis.fetch as TrackerFetchLike);
  const url = resolveGraphqlUrl(options);
  const timeoutMs = options.timeoutMs ?? 10_000;
  const policy = options.policy ?? resolveBoardSyncPolicy();
  const tokens = [
    ...new Set([options.token, options.fallbackToken, ...(options.tokenCandidates ?? [])].filter((t): t is string => Boolean(t))),
  ];

  let boardsScanned = 0;
  let itemsScanned = 0;
  let itemsUpdated = 0;
  const skippedProjects: string[] = [];

  for (const rawId of options.projectIds) {
    const projectId = rawId.trim();
    if (!projectId) continue;

    let project: DirectProjectNode | null | undefined;
    let fieldId: string | undefined;
    let optionByName = new Map<string, string>();
    let winningToken: string | undefined;

    for (const token of tokens.length > 0 ? tokens : [undefined]) {
      const res = await runGraphQl(fetchImpl, url, token, timeoutMs, DIRECT_BOARD_QUERY, { projectId, cursor: null });
      const candidate = res.payload.data?.node;

      if (res.status === 401 || res.status === 403 || hasProjectErrors(res.payload) || !candidate?.field?.id) continue;
      const optionsByName = new Map(
        (candidate.field.options ?? []).filter((o) => o.id && o.name).map((o) => [o.name!, o.id!] as const),
      );

      if (optionsByName.size === 0) continue;
      project = candidate;
      fieldId = candidate.field.id;
      optionByName = optionsByName;
      winningToken = token;
      break;
    }

    if (!project || !fieldId) {
      skippedProjects.push(projectId);
      continue;
    }

    boardsScanned += 1;
    let current: DirectProjectNode | null | undefined = project;

    for (let page = 0; page < 10 && current; page += 1) {
      let aborted = false;

      for (const item of current.items?.nodes ?? []) {
        const content = item?.content;
        const repoSlug = content?.repository?.nameWithOwner;
        if (!item?.id || !content?.number || !repoSlug) continue;

        itemsScanned += 1;
        const issueSlug = `${repoSlug}#${content.number}`.toLowerCase();
        if (options.onlyIssueFilter && issueSlug !== options.onlyIssueFilter.slug.toLowerCase()) continue;

        const labels = (content.labels?.nodes ?? []).map((l) => l.name ?? '').filter(Boolean);
        const targetCol = deriveTargetColumn(content.state, labels, policy, options.onlyIssueFilter);
        if (!targetCol) continue;

        const optionId = optionByName.get(targetCol);
        if (!optionId || item.statusValue?.optionId === optionId) continue;

        if (!options.dryRun) {
          const mut = await runGraphQl(fetchImpl, url, winningToken, timeoutMs, UPDATE_FIELD_MUTATION, {
            projectId, itemId: item.id, fieldId, optionId,
          });
          if (mut.status === 401 || mut.status === 403 || hasProjectErrors(mut.payload)) {
            skippedProjects.push(projectId);
            aborted = true;
            break;
          }
        }
        itemsUpdated += 1;
      }
      if (aborted) break;

      const pageInfo = current.items?.pageInfo;
      if (pageInfo?.hasNextPage && pageInfo.endCursor) {
        const next = await runGraphQl(fetchImpl, url, winningToken, timeoutMs, DIRECT_BOARD_QUERY, {
          projectId, cursor: pageInfo.endCursor,
        });
        if (next.status === 401 || next.status === 403 || hasProjectErrors(next.payload)) break;
        current = next.payload.data?.node;
      } else {
        break;
      }
    }
  }

  const uniqueSkipped = [...new Set(skippedProjects)];
  return {
    boardsScanned,
    itemsScanned,
    itemsUpdated,
    ...(uniqueSkipped.length > 0 ? { skippedProjects: uniqueSkipped } : {}),
    ...(uniqueSkipped.length > 0 && boardsScanned === 0
      ? { skippedReason: `ProjectV2 access denied for ${uniqueSkipped.join(', ')}.` }
      : {}),
  };
}
