import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { USER_AGENT } from '../httpDefaults.ts';
import type { ResolvedBoardSyncPolicy } from '../types/policy.ts';
import { PROVIDER_DEFAULTS } from '../providerDefaults.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';
import { planDeliveryParity } from './boardSyncPolicy.ts';

/** Optional filter narrowing direct ProjectV2 reconciliation to one `owner/repo#num` card. */
export interface SingleIssueBoardFilter {
  readonly slug: string;
  readonly targetColumn: string;
}

/** Parsed ProjectV2 item node for direct board reconciliation. */
export interface DirectBoardItemNode {
  readonly id?: string;
  readonly statusValue?: { readonly optionId?: string } | null;
  readonly content?: {
    readonly number?: number;
    readonly state?: string;
    readonly repository?: { readonly nameWithOwner?: string };
    readonly labels?: { readonly nodes?: ReadonlyArray<{ readonly name?: string }> };
  } | null;
}

/** Parsed ProjectV2 node returned by `DIRECT_BOARD_QUERY`. */
export interface DirectProjectNode {
  readonly id?: string;
  readonly field?: { readonly id?: string; readonly options?: ReadonlyArray<{ readonly id?: string; readonly name?: string }> } | null;
  readonly items?: {
    readonly pageInfo?: { readonly hasNextPage?: boolean; readonly endCursor?: string | null };
    readonly nodes?: ReadonlyArray<DirectBoardItemNode | null>;
  };
}

/** Parsed GraphQL payload for direct board queries and mutations. */
export interface DirectGraphQlPayload {
  readonly data?: { readonly node?: DirectProjectNode | null };
  readonly errors?: ReadonlyArray<{ readonly type?: string; readonly message?: string }>;
}

export const DIRECT_BOARD_QUERY =
  'query($projectId:ID!,$cursor:String){node(id:$projectId){... on ProjectV2{id field(name:"Status"){... on ProjectV2SingleSelectField{id options{id name}}} items(first:100,after:$cursor){pageInfo{hasNextPage endCursor} nodes{id statusValue:fieldValueByName(name:"Status"){... on ProjectV2ItemFieldSingleSelectValue{optionId}} content{... on Issue{number state repository{nameWithOwner} labels(first:15){nodes{name}}}}}}}}}';

export const UPDATE_FIELD_MUTATION =
  'mutation($projectId:ID!,$itemId:ID!,$fieldId:ID!,$optionId:String!){updateProjectV2ItemFieldValue(input:{projectId:$projectId,itemId:$itemId,fieldId:$fieldId,value:{singleSelectOptionId:$optionId}}){projectV2Item{id}}}';

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const parseDirectPayload = (raw: unknown): DirectGraphQlPayload => {
  if (!isRecord(raw)) return {};

  const dataObj = isRecord(raw['data']) ? raw['data'] : undefined;
  const nodeVal: DirectProjectNode | null | undefined =
    dataObj && isRecord(dataObj['node']) ? (dataObj['node'] satisfies DirectProjectNode) : dataObj?.['node'] === null ? null : undefined;

  const errors = Array.isArray(raw['errors'])
    ? raw['errors'].filter(isRecord).map((e) => ({
      ...(typeof e['type'] === 'string' ? { type: e['type'] } : {}),
      ...(typeof e['message'] === 'string' ? { message: e['message'] } : {}),
    }))
    : undefined;

  return {
    ...(nodeVal !== undefined ? { data: { node: nodeVal } } : {}),
    ...(errors !== undefined ? { errors } : {}),
  };
};

/** Resolves the GitHub GraphQL URL from explicit `graphqlUrl` or `apiBaseUrl`. */
export const resolveDirectGraphqlUrl = (options: { readonly graphqlUrl?: string; readonly apiBaseUrl?: string }): string => {
  if (options.graphqlUrl) return options.graphqlUrl;
  const base = (options.apiBaseUrl ?? PROVIDER_DEFAULTS.githubApiBaseUrl).replace(/\/+$/, '');
  return base.endsWith('/api/v3') ? `${base.slice(0, -3)}/graphql` : `${base}/graphql`;
};

/** Executes one GraphQL POST request and returns a validated `DirectGraphQlPayload`. */
export const runDirectGraphQl = async (
  fetchImpl: TrackerFetchLike,
  url: string,
  token: string | undefined,
  timeoutMs: number,
  query: string,
  variables: Record<string, unknown>,
): Promise<{ readonly status: number; readonly payload: DirectGraphQlPayload }> => {
  const headers: Record<string, string> = {
    Accept: CONTENT_TYPE.GITHUB_JSON,
    'Content-Type': CONTENT_TYPE.JSON,
    'User-Agent': USER_AGENT,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const res = await fetchImpl(url, {
    method: HTTP_METHOD.POST, headers, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(timeoutMs),
  });

  const text = await res.text();
  const parsed: unknown = text ? JSON.parse(text) : {};
  return { status: res.status, payload: parseDirectPayload(parsed) };
};

/** Returns true if a GraphQL payload includes any errors. */
export const hasDirectProjectErrors = (payload: DirectGraphQlPayload): boolean => {
  return (payload.errors?.length ?? 0) > 0;
};

/** Resolves the target ProjectV2 column name for an issue or single-issue filter. */
export const deriveDirectTargetColumn = (
  state: string | undefined,
  labels: readonly string[],
  policy: ResolvedBoardSyncPolicy,
  onlyIssueFilter?: SingleIssueBoardFilter,
): string | undefined => {
  if (onlyIssueFilter) return onlyIssueFilter.targetColumn;
  const plan = planDeliveryParity({ state: state ?? 'OPEN', labels }, policy);
  return plan.ambiguous ? undefined : plan.targetColumn;
};

/** Extracts `name -> optionId` map from a ProjectV2 single-select field. */
export const buildProjectOptionMap = (
  field: DirectProjectNode['field'],
): Map<string, string> => {
  const map = new Map<string, string>();
  for (const opt of field?.options ?? []) {
    if (opt.id && opt.name) map.set(opt.name, opt.id);
  }
  return map;
};
