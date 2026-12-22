import type { DeliveryState } from './deliveryTypes.ts';
import type { TrackerFetchLike } from './types.ts';

/** Canonical mapping from deterministic `delivery:*` FSM states to GitHub Projects v2 Status column names. */
export const DELIVERY_STATE_TO_PROJECT_STATUS: Readonly<Record<DeliveryState, string>> = {
  'delivery:in-progress': 'In Progress',
  'delivery:merged-pending-prod': 'Merged (Pending Prod)',
  'delivery:verification-failed': 'Verification Failed',
  'delivery:remediating': 'Remediating',
  'delivery:live-verified': 'Live Verified',
};

/** Options for synchronizing a GitHub issue's linked Projects v2 Status columns to a `DeliveryState`. */
export interface SyncIssueProjectV2StatusOptions {
  readonly owner: string;
  readonly repo: string;
  readonly issueNumber: number;
  readonly nextState: DeliveryState;
  readonly verificationOption?: string;
  readonly token?: string;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

/** Fail-safe outcome returned by `syncIssueProjectV2Status`. */
export interface SyncIssueProjectV2StatusResult {
  readonly syncedProjects: number;
  readonly skippedReason?: string;
}

interface ProjectV2ItemNode {
  readonly id?: string;
  readonly project?: {
    readonly id?: string;
    readonly field?: { readonly id?: string; readonly options?: ReadonlyArray<{ readonly id?: string; readonly name?: string }> } | null;
    readonly verificationField?: { readonly id?: string; readonly options?: ReadonlyArray<{ readonly id?: string; readonly name?: string }> } | null;
  } | null;
}

interface GraphQlResponsePayload {
  readonly data?: {
    readonly repository?: {
      readonly issue?: { readonly projectItems?: { readonly nodes?: readonly (ProjectV2ItemNode | null)[] } } | null;
    } | null;
  };
  readonly errors?: ReadonlyArray<{ readonly type?: string; readonly message?: string }>;
}

const PROJECT_ITEMS_QUERY =
  'query($owner:String!,$repo:String!,$number:Int!){repository(owner:$owner,name:$repo){issue(number:$number){projectItems(first:10){nodes{id project{id field(name:"Status"){... on ProjectV2SingleSelectField{id options{id name}}} verificationField:field(name:"Verification"){... on ProjectV2SingleSelectField{id options{id name}}}}}}}}}';

const UPDATE_STATUS_MUTATION =
  'mutation($projectId:ID!,$itemId:ID!,$fieldId:ID!,$optionId:String!){updateProjectV2ItemFieldValue(input:{projectId:$projectId,itemId:$itemId,fieldId:$fieldId,value:{singleSelectOptionId:$optionId}}){projectV2Item{id}}}';

function deriveGraphqlUrl(apiBaseUrl?: string): string {
  const base = (apiBaseUrl ?? 'https://api.github.com').replace(/\/+$/, '');
  return base.endsWith('/api/v3') ? `${base.slice(0, -3)}/graphql` : `${base}/graphql`;
}

function detectScopeError(errors?: GraphQlResponsePayload['errors']): string | undefined {
  for (const err of errors ?? []) {
    const code = (err.type ?? '').toUpperCase();
    const msg = err.message ?? '';
    if (
      code === 'FORBIDDEN' ||
      code === 'INSUFFICIENT_SCOPES' ||
      code === 'RESOURCE_NOT_ACCESSIBLE' ||
      /(?:insufficient|forbidden|project|not accessible|scope)/i.test(msg)
    ) {
      return msg || code;
    }
  }
  return undefined;
}

async function postGraphQl(
  fetchImpl: TrackerFetchLike,
  url: string,
  token: string | undefined,
  timeoutMs: number,
  query: string,
  variables: Record<string, unknown>,
): Promise<{ readonly status: number; readonly payload: GraphQlResponsePayload }> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'User-Agent': 'build-once-spa-governance',
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetchImpl(url, {
    method: 'POST', headers, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  return { status: res.status, payload: text ? (JSON.parse(text) as GraphQlResponsePayload) : {} };
}

/** Moves an issue's linked GitHub Projects v2 cards to the column matching `nextState` (fail-safe on scope errors). */
export async function syncIssueProjectV2Status(
  options: SyncIssueProjectV2StatusOptions,
): Promise<SyncIssueProjectV2StatusResult> {
  const fetchImpl = options.fetchImpl ?? (globalThis.fetch as TrackerFetchLike);
  const graphqlUrl = options.graphqlUrl ?? deriveGraphqlUrl(options.apiBaseUrl);
  const timeoutMs = options.timeoutMs ?? 10000;
  const targetColumn = DELIVERY_STATE_TO_PROJECT_STATUS[options.nextState];

  const queryRes = await postGraphQl(fetchImpl, graphqlUrl, options.token, timeoutMs, PROJECT_ITEMS_QUERY, {
    owner: options.owner, repo: options.repo, number: options.issueNumber,
  });
  if (queryRes.status === 401 || queryRes.status === 403) {
    return { syncedProjects: 0, skippedReason: `GitHub Projects v2 skipped (HTTP ${queryRes.status} insufficient scope).` };
  }

  const scopeReason = detectScopeError(queryRes.payload.errors);
  if (scopeReason) return { syncedProjects: 0, skippedReason: `GitHub Projects v2 skipped (${scopeReason}).` };

  const nodes = queryRes.payload.data?.repository?.issue?.projectItems?.nodes ?? [];
  let syncedProjects = 0;

  for (const node of nodes) {
    const itemId = node?.id;
    const projectId = node?.project?.id;
    const fieldId = node?.project?.field?.id;
    const option = node?.project?.field?.options?.find((opt) => opt.name === targetColumn);
    if (!itemId || !projectId || !fieldId || !option?.id) continue;

    const mutRes = await postGraphQl(fetchImpl, graphqlUrl, options.token, timeoutMs, UPDATE_STATUS_MUTATION, {
      projectId, itemId, fieldId, optionId: option.id,
    });
    if (mutRes.status === 401 || mutRes.status === 403) {
      return { syncedProjects, skippedReason: `GitHub Projects v2 mutation skipped (HTTP ${mutRes.status}).` };
    }

    const mutScope = detectScopeError(mutRes.payload.errors);
    if (mutScope) return { syncedProjects, skippedReason: `GitHub Projects v2 mutation skipped (${mutScope}).` };

    if (options.verificationOption) {
      const vFieldId = node?.project?.verificationField?.id;
      const vOpt = node?.project?.verificationField?.options?.find((o) => o.name === options.verificationOption);
      if (vFieldId && vOpt?.id) {
        await postGraphQl(fetchImpl, graphqlUrl, options.token, timeoutMs, UPDATE_STATUS_MUTATION, {
          projectId, itemId, fieldId: vFieldId, optionId: vOpt.id,
        });
      }
    }

    syncedProjects += 1;
  }

  return { syncedProjects };
}
