import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { USER_AGENT } from '../httpDefaults.ts';
import { PROVIDER_DEFAULTS } from '../providerDefaults.ts';
import type { ParityGraphQlPayload, ProjectParityNode, ReconcileDeliveryParityOptions } from '../types/deliveryParity.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';

export const PARITY_QUERY =
  'query($projectId:ID!,$cursor:String){node(id:$projectId){... on ProjectV2{id field(name:"Status"){... on ProjectV2SingleSelectField{id options{id name}}} items(first:100,after:$cursor){pageInfo{hasNextPage endCursor} nodes{id statusValue:fieldValueByName(name:"Status"){... on ProjectV2ItemFieldSingleSelectValue{optionId name}} content{... on Issue{number state title repository{nameWithOwner} labels(first:30){nodes{name}} closedByPullRequestsReferences(first:10){nodes{merged}}}}}}}}}';
export const STATUS_MUTATION =
  'mutation($projectId:ID!,$itemId:ID!,$fieldId:ID!,$optionId:String!){updateProjectV2ItemFieldValue(input:{projectId:$projectId,itemId:$itemId,fieldId:$fieldId,value:{singleSelectOptionId:$optionId}}){projectV2Item{id}}}';

export const resolveGraphqlUrl = (options: ReconcileDeliveryParityOptions): string => {
  if (options.graphqlUrl) return options.graphqlUrl;
  const base = (options.apiBaseUrl ?? PROVIDER_DEFAULTS.githubApiBaseUrl).replace(/\/+$/, '');
  return base.endsWith('/api/v3') ? `${base.slice(0, -3)}/graphql` : `${base}/graphql`;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const parseParityPayload = (raw: unknown): ParityGraphQlPayload => {
  if (!isRecord(raw)) return {};

  const dataObj = isRecord(raw['data']) ? raw['data'] : undefined;
  const nodeVal: ProjectParityNode | null | undefined =
    dataObj && isRecord(dataObj['node']) ? (dataObj['node'] satisfies ProjectParityNode) : dataObj?.['node'] === null ? null : undefined;

  const errors = Array.isArray(raw['errors'])
    ? raw['errors'].filter(isRecord).map((e) => ({
      ...(typeof e['message'] === 'string' ? { message: e['message'] } : {}),
      ...(typeof e['type'] === 'string' ? { type: e['type'] } : {}),
    }))
    : undefined;

  return {
    ...(nodeVal !== undefined ? { data: { node: nodeVal } } : {}),
    ...(errors !== undefined ? { errors } : {}),
  };
};

export const graphQl = async (
  fetchImpl: TrackerFetchLike,
  url: string,
  token: string | undefined,
  timeoutMs: number,
  query: string,
  variables: Record<string, unknown>,
): Promise<{ readonly status: number; readonly payload: ParityGraphQlPayload }> => {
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
  return { status: res.status, payload: parseParityPayload(parsed) };
};

export const rest = async (
  fetchImpl: TrackerFetchLike,
  url: string,
  method: string,
  token: string | undefined,
  timeoutMs: number,
  body?: unknown,
): Promise<number> => {
  const headers: Record<string, string> = {
    Accept: CONTENT_TYPE.GITHUB_JSON,
    'User-Agent': USER_AGENT,
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(body !== undefined ? { 'Content-Type': CONTENT_TYPE.JSON } : {}),
  };
  const res = await fetchImpl(url, {
    method,
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  return res.status;
};
