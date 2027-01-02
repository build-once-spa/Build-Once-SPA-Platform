import { HTTP_DEFAULTS } from '../httpDefaults.ts';
import type { IssueRecord, ProjectParityNode, ReconcileDeliveryParityOptions } from '../types/deliveryParity.ts';
import type { GitHubTokenProvider, TrackerFetchLike } from '../types/tracker.ts';
import { graphQl, PARITY_QUERY } from './deliveryParityGraphql.ts';

/** Builds deduplicated token candidates from explicit/fallback tokens and per-owner App installation tokens. */
export const resolveProjectBoardTokens = async (options: {
  readonly token?: string;
  readonly fallbackToken?: string;
  readonly getToken?: GitHubTokenProvider;
  readonly ownerLogins?: readonly string[];
}): Promise<string[]> => {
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
};

const collectItems = (records: Map<string, IssueRecord>, projectId: string, node: ProjectParityNode, token?: string): number => {
  const field = node.field;
  if (!field?.id) return 0;
  const options = new Map<string, string>();
  for (const opt of field.options ?? []) {
    if (opt.id && opt.name) options.set(opt.name, opt.id);
  }
  let scanned = 0;

  for (const item of node.items?.nodes ?? []) {
    const content = item?.content;
    const repo = content?.repository?.nameWithOwner;

    if (!item?.id || !content?.number || !repo || !content.state) continue;
    scanned += 1;

    const key = `${repo}#${content.number}`;
    const referencedByMergedPr = (content.closedByPullRequestsReferences?.nodes ?? []).some((prNode) => prNode?.merged === true);

    const record = records.get(key) ?? {
      repo, issueNumber: content.number, title: content.title ?? '', state: content.state,
      labels: (content.labels?.nodes ?? []).map((l) => l.name ?? '').filter(Boolean),
      referencedByMergedPr,
      items: [],
    };

    record.items.push({
      projectId, itemId: item.id, fieldId: field.id,
      ...(token === undefined ? {} : { token }),
      ...(item.statusValue?.optionId === undefined ? {} : { currentOptionId: item.statusValue.optionId }),
      ...(item.statusValue?.name === undefined ? {} : { currentOptionName: item.statusValue.name }),
      options,
    });
    records.set(key, record);
  }
  return scanned;
};

/** Scans configured ProjectV2 boards via GraphQL and aggregates issues + card references. */
export const scanProjects = async (
  options: ReconcileDeliveryParityOptions,
  fetchImpl: TrackerFetchLike,
  url: string,
  tokens: readonly string[],
  projectIds: readonly string[],
  targetProjects: readonly string[],
): Promise<{ readonly records: Map<string, IssueRecord>; readonly boardsScanned: number; readonly itemsScanned: number; readonly denied: readonly string[] }> => {
  const timeoutMs = options.timeoutMs ?? HTTP_DEFAULTS.timeoutMs;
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
  return {
    records,
    boardsScanned,
    itemsScanned,
    denied,
  };
};
