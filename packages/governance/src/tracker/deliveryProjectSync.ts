import { DEFAULT_DELIVERY_STATUS_MAPPING } from './boardSyncPolicy.ts';
import type { DeliveryState } from './deliveryTypes.ts';
import { reconcileProjectV2BoardsById } from './projectBoardDirectSync.ts';
import type { TrackerFetchLike } from './types.ts';

/** Canonical mapping from deterministic `delivery:*` FSM states to GitHub Projects v2 Status column names. */
export const DELIVERY_STATE_TO_PROJECT_STATUS: Readonly<Record<DeliveryState, string>> = DEFAULT_DELIVERY_STATUS_MAPPING;

/** Options for synchronizing a GitHub issue's linked Projects v2 Status columns to a `DeliveryState` or column name. */
export interface SyncIssueProjectV2StatusOptions {
  readonly owner: string;
  readonly repo: string;
  readonly issueNumber: number;
  readonly nextState?: DeliveryState;
  readonly targetColumn?: string;
  readonly verificationOption?: string;
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly tokenCandidates?: readonly string[];
  readonly extraProjectIds?: readonly string[];
  readonly dryRun?: boolean;
  readonly apiBaseUrl?: string;
  readonly graphqlUrl?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: TrackerFetchLike;
}

/** Fail-safe outcome returned by `syncIssueProjectV2Status`. */
export interface SyncIssueProjectV2StatusResult {
  readonly syncedProjects: number;
  readonly updatedProjects: number;
  readonly skippedReason?: string;
}

interface ProjectV2ItemNode {
  readonly id?: string;
  readonly statusValue?: { readonly optionId?: string } | null;
  readonly verificationValue?: { readonly optionId?: string } | null;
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
  'query($owner:String!,$repo:String!,$number:Int!){repository(owner:$owner,name:$repo){issue(number:$number){projectItems(first:10){nodes{id statusValue:fieldValueByName(name:"Status"){... on ProjectV2ItemFieldSingleSelectValue{optionId}} verificationValue:fieldValueByName(name:"Verification"){... on ProjectV2ItemFieldSingleSelectValue{optionId}} project{id field(name:"Status"){... on ProjectV2SingleSelectField{id options{id name}}} verificationField:field(name:"Verification"){... on ProjectV2SingleSelectField{id options{id name}}}}}}}}}';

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

async function syncWithSingleToken(
  options: SyncIssueProjectV2StatusOptions,
  token: string | undefined,
  targetColumn: string,
  syncedProjectIds: Set<string>,
): Promise<{ readonly synced: number; readonly updated: number; readonly skippedReason?: string }> {
  const fetchImpl = options.fetchImpl ?? (globalThis.fetch as TrackerFetchLike);
  const graphqlUrl = options.graphqlUrl ?? deriveGraphqlUrl(options.apiBaseUrl);
  const timeoutMs = options.timeoutMs ?? 10000;
  const dryRun = Boolean(options.dryRun);

  const queryRes = await postGraphQl(fetchImpl, graphqlUrl, token, timeoutMs, PROJECT_ITEMS_QUERY, {
    owner: options.owner, repo: options.repo, number: options.issueNumber,
  });
  if (queryRes.status === 401 || queryRes.status === 403) {
    return { synced: 0, updated: 0, skippedReason: `GitHub Projects v2 skipped (HTTP ${queryRes.status} insufficient scope).` };
  }

  const scopeReason = detectScopeError(queryRes.payload.errors);
  if (scopeReason) return { synced: 0, updated: 0, skippedReason: `GitHub Projects v2 skipped (${scopeReason}).` };

  const nodes = queryRes.payload.data?.repository?.issue?.projectItems?.nodes ?? [];
  let synced = 0;
  let updated = 0;

  for (const node of nodes) {
    const itemId = node?.id;
    const projectId = node?.project?.id;
    const fieldId = node?.project?.field?.id;
    const option = node?.project?.field?.options?.find((opt) => opt.name === targetColumn);
    if (!itemId || !projectId || !fieldId || !option?.id || syncedProjectIds.has(projectId)) continue;

    let drifted = false;
    if (node?.statusValue?.optionId !== option.id) {
      drifted = true;
      if (!dryRun) {
        const mutRes = await postGraphQl(fetchImpl, graphqlUrl, token, timeoutMs, UPDATE_STATUS_MUTATION, {
          projectId, itemId, fieldId, optionId: option.id,
        });
        if (mutRes.status === 401 || mutRes.status === 403) {
          return { synced, updated, skippedReason: `GitHub Projects v2 mutation skipped (HTTP ${mutRes.status}).` };
        }
        const mutScope = detectScopeError(mutRes.payload.errors);
        if (mutScope) return { synced, updated, skippedReason: `GitHub Projects v2 mutation skipped (${mutScope}).` };
      }
    }

    if (options.verificationOption) {
      const vFieldId = node?.project?.verificationField?.id;
      const vOpt = node?.project?.verificationField?.options?.find((o) => o.name === options.verificationOption);
      if (vFieldId && vOpt?.id && node?.verificationValue?.optionId !== vOpt.id) {
        drifted = true;
        if (!dryRun) {
          await postGraphQl(fetchImpl, graphqlUrl, token, timeoutMs, UPDATE_STATUS_MUTATION, {
            projectId, itemId, fieldId: vFieldId, optionId: vOpt.id,
          });
        }
      }
    }

    syncedProjectIds.add(projectId);
    synced += 1;
    if (drifted) updated += 1;
  }

  return { synced, updated };
}

/** Moves an issue's linked GitHub Projects v2 cards to the target column (fail-safe with token fallbacks). */
export async function syncIssueProjectV2Status(
  options: SyncIssueProjectV2StatusOptions,
): Promise<SyncIssueProjectV2StatusResult> {
  const targetColumn = options.targetColumn ?? (options.nextState ? DELIVERY_STATE_TO_PROJECT_STATUS[options.nextState] : undefined);
  if (!targetColumn) return { syncedProjects: 0, updatedProjects: 0, skippedReason: 'No target column resolved.' };

  const candidates = [...new Set([options.token, options.fallbackToken, ...(options.tokenCandidates ?? [])].filter((t): t is string => Boolean(t)))];
  const syncedProjectIds = new Set<string>();
  let synced = 0;
  let updated = 0;
  let skippedReason: string | undefined;

  for (const token of candidates.length > 0 ? candidates : [undefined]) {
    const outcome = await syncWithSingleToken(options, token, targetColumn, syncedProjectIds);
    synced += outcome.synced;
    updated += outcome.updated;
    if (!outcome.skippedReason) skippedReason = undefined;
    else skippedReason = outcome.skippedReason;
  }

  const missingExtra = (options.extraProjectIds ?? []).filter((id) => id && !syncedProjectIds.has(id));
  if (missingExtra.length > 0) {
    const direct = await reconcileProjectV2BoardsById({
      projectIds: missingExtra, token: options.token, fallbackToken: options.fallbackToken,
      tokenCandidates: options.tokenCandidates, apiBaseUrl: options.apiBaseUrl, graphqlUrl: options.graphqlUrl,
      timeoutMs: options.timeoutMs, fetchImpl: options.fetchImpl, dryRun: options.dryRun,
      onlyIssueFilter: { slug: `${options.owner}/${options.repo}#${options.issueNumber}`, targetColumn },
    });
    updated += direct.itemsUpdated;
    if (direct.itemsUpdated > 0) skippedReason = undefined;
  }

  return skippedReason && synced === 0
    ? { syncedProjects: 0, updatedProjects: 0, skippedReason }
    : { syncedProjects: synced, updatedProjects: updated, ...(skippedReason ? { skippedReason } : {}) };
}
