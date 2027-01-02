import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import type {
  BoardItem,
  BoardSnapshot,
  PriorityGraphQlPayload,
  ProjectBoardNode,
  ProjectItemNode,
  ReconcilePriorityScoreOptions,
} from '../types/priorityScore.ts';
import { HTTP_DEFAULTS, USER_AGENT } from '../httpDefaults.ts';
import { PROVIDER_DEFAULTS } from '../providerDefaults.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';

export const BOARD_QUERY =
  'query($projectId:ID!,$cursor:String){node(id:$projectId){... on ProjectV2{id fields(first:100){nodes{... on ProjectV2FieldCommon{id name dataType}}} items(first:100,after:$cursor){pageInfo{hasNextPage endCursor} nodes{id content{... on Issue{number state title repository{nameWithOwner}}} fieldValues(first:60){nodes{... on ProjectV2ItemFieldNumberValue{number field{... on ProjectV2FieldCommon{name}}}}}}}}}}';
export const RENAME_FIELD_MUTATION =
  'mutation($fieldId:ID!,$name:String!){updateProjectV2Field(input:{fieldId:$fieldId,name:$name}){projectV2Field{... on ProjectV2FieldCommon{id name dataType}}}}';
export const CREATE_FIELD_MUTATION =
  'mutation($projectId:ID!,$name:String!){createProjectV2Field(input:{projectId:$projectId,dataType:NUMBER,name:$name}){projectV2Field{... on ProjectV2FieldCommon{id name dataType}}}}';
export const UPDATE_NUMBER_MUTATION =
  'mutation($projectId:ID!,$itemId:ID!,$fieldId:ID!,$number:Float!){updateProjectV2ItemFieldValue(input:{projectId:$projectId,itemId:$itemId,fieldId:$fieldId,value:{number:$number}}){projectV2Item{id}}}';
export const CLEAR_FIELD_MUTATION =
  'mutation($projectId:ID!,$itemId:ID!,$fieldId:ID!){clearProjectV2ItemFieldValue(input:{projectId:$projectId,itemId:$itemId,fieldId:$fieldId}){projectV2Item{id}}}';

export const resolveGraphqlUrl = (options: ReconcilePriorityScoreOptions): string => {
  if (options.graphqlUrl) return options.graphqlUrl;
  const base = (options.apiBaseUrl ?? PROVIDER_DEFAULTS.githubApiBaseUrl).replace(/\/+$/, '');
  return base.endsWith('/api/v3') ? `${base.slice(0, -3)}/graphql` : `${base}/graphql`;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const parsePriorityPayload = (raw: unknown): PriorityGraphQlPayload => {
  if (!isRecord(raw)) return {};

  const dataObj = isRecord(raw['data']) ? raw['data'] : undefined;
  const errors = Array.isArray(raw['errors'])
    ? raw['errors'].filter(isRecord).map((e) => ({
      ...(typeof e['message'] === 'string' ? { message: e['message'] } : {}),
      ...(typeof e['type'] === 'string' ? { type: e['type'] } : {}),
    }))
    : undefined;

  return {
    ...(dataObj ? { data: dataObj satisfies NonNullable<PriorityGraphQlPayload['data']> } : {}),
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
): Promise<{ readonly status: number; readonly payload: PriorityGraphQlPayload }> => {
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
  return { status: res.status, payload: parsePriorityPayload(parsed) };
};

export const hasErrors = (payload: PriorityGraphQlPayload): boolean => {
  return (payload.errors?.length ?? 0) > 0;
};

const parseBoardItems = (projectId: string, nodes: readonly ProjectItemNode[]): readonly BoardItem[] => {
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
};

export const scanBoard = async (
  options: ReconcilePriorityScoreOptions,
  fetchImpl: TrackerFetchLike,
  url: string,
  tokens: readonly string[],
  projectId: string,
): Promise<{ readonly board?: BoardSnapshot; readonly itemsScanned: number }> => {
  const timeoutMs = options.timeoutMs ?? HTTP_DEFAULTS.timeoutMs;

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
    return {
      board: {
        projectId,
        ...(token === undefined ? {} : { token }),
        fields,
        items,
      }, itemsScanned: scanned
    };
  }
  return { itemsScanned: 0 };
};
