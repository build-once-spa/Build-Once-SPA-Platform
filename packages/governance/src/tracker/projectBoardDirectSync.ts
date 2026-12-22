import { resolveCurrentDeliveryState } from './deliveryFsm.ts';
import type { DeliveryState } from './deliveryTypes.ts';
import type { TrackerFetchLike } from './types.ts';

const STATE_TO_COLUMN: Readonly<Record<DeliveryState, string>> = {
  'delivery:in-progress': 'In Progress',
  'delivery:merged-pending-prod': 'Merged (Pending Prod)',
  'delivery:verification-failed': 'Verification Failed',
  'delivery:remediating': 'Remediating',
  'delivery:live-verified': 'Live Verified',
};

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

/** Reconciles GitHub Projects v2 cards directly by ProjectV2 node ID (handles cross-owner personal/org boards). */
export async function reconcileProjectV2BoardsById(
  options: ReconcileProjectV2BoardsOptions,
): Promise<ReconcileProjectV2BoardsResult> {
  const fetchImpl = options.fetchImpl ?? (globalThis.fetch as TrackerFetchLike);
  const url = resolveGraphqlUrl(options);
  const timeoutMs = options.timeoutMs ?? 10_000;
  const token = options.fallbackToken ?? options.token;

  let boardsScanned = 0;
  let itemsScanned = 0;
  let itemsUpdated = 0;

  for (const rawId of options.projectIds) {
    const projectId = rawId.trim();
    if (!projectId) continue;

    let cursor: string | null = null;
    let countedBoard = false;

    for (let page = 0; page < 10; page += 1) {
      const res = await runGraphQl(fetchImpl, url, token, timeoutMs, DIRECT_BOARD_QUERY, { projectId, cursor });
      if (res.status === 401 || res.status === 403 || (res.payload.errors?.length ?? 0) > 0) break;

      const project = res.payload.data?.node;
      const fieldId = project?.field?.id;
      const optionByName = new Map((project?.field?.options ?? []).filter((o) => o.id && o.name).map((o) => [o.name!, o.id!]));
      if (!project || !fieldId || optionByName.size === 0) break;

      if (!countedBoard) { boardsScanned += 1; countedBoard = true; }

      for (const item of project.items?.nodes ?? []) {
        const content = item?.content;
        const repoSlug = content?.repository?.nameWithOwner;
        if (!item?.id || !content?.number || !repoSlug) continue;

        itemsScanned += 1;
        const issueSlug = `${repoSlug}#${content.number}`.toLowerCase();
        if (options.onlyIssueFilter && issueSlug !== options.onlyIssueFilter.slug.toLowerCase()) continue;

        const labels = (content.labels?.nodes ?? []).map((l) => l.name ?? '').filter(Boolean);
        const deliveryState = resolveCurrentDeliveryState(labels);
        const targetCol = options.onlyIssueFilter
          ? options.onlyIssueFilter.targetColumn
          : deliveryState ? STATE_TO_COLUMN[deliveryState] : content.state === 'CLOSED' ? 'Live Verified' : 'Backlog';

        const optionId = optionByName.get(targetCol);
        if (!optionId || item.statusValue?.optionId === optionId) continue;

        if (!options.dryRun) {
          await runGraphQl(fetchImpl, url, token, timeoutMs, UPDATE_FIELD_MUTATION, {
            projectId, itemId: item.id, fieldId, optionId,
          });
        }
        itemsUpdated += 1;
      }

      const pageInfo = project.items?.pageInfo;
      if (!pageInfo?.hasNextPage || !pageInfo.endCursor) break;
      cursor = pageInfo.endCursor;
    }
  }

  return { boardsScanned, itemsScanned, itemsUpdated };
}
