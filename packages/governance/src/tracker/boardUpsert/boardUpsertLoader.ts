import { runBoardGraphQl } from './repoDiscovery.ts';
import type { BoardGraphQlContext, BoardUpsertOptions, IssueStateFilter } from './types.ts';

const PROJECT_ITEMS_QUERY = 'query($projectId:ID!,$cursor:String){node(id:$projectId){... on ProjectV2{id field(name:"Status"){... on ProjectV2SingleSelectField{id options{id name}}} items(first:100,after:$cursor){pageInfo{hasNextPage endCursor} nodes{id content{... on Issue{id}}}}}}}';
const REPO_ISSUES_QUERY = 'query($owner:String!,$name:String!,$cursor:String,$states:[IssueState!],$since:DateTime){repository(owner:$owner,name:$name){issues(first:100,after:$cursor,states:$states,filterBy:{since:$since}){pageInfo{hasNextPage endCursor} nodes{id number state}}}}';

/** Loaded ProjectV2 board metadata and existing issue content IDs. */
export interface LoadedProjectBoard {
  readonly projectId: string; readonly token?: string; readonly statusFieldId?: string;
  readonly initialStatusOptionId?: string; readonly existingContentIds: Set<string>;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Collects deduplicated candidate auth tokens for ProjectV2 board queries. */
export const resolveTokenCandidates = async (options: BoardUpsertOptions, owners: readonly string[]): Promise<readonly (string | undefined)[]> => {
  const tokens: string[] = [];
  if (options.token) tokens.push(options.token);
  if (options.getToken) {
    for (const owner of owners) {
      const minted = await options.getToken(owner).catch(() => undefined);
      if (minted) tokens.push(minted);
    }
  }
  if (options.fallbackToken) tokens.push(options.fallbackToken);
  const unique = [...new Set(tokens.filter(Boolean))];
  return unique.length > 0 ? unique : [undefined];
};

/** Loads one ProjectV2 board's Status field options and all existing issue content IDs. */
export const loadProjectBoard = async (
  ctx: BoardGraphQlContext, projectId: string, tokens: readonly (string | undefined)[], initialStatusName: string | false,
): Promise<{ readonly board?: LoadedProjectBoard; readonly error?: string }> => {
  let lastError = `ProjectV2 "${projectId}" could not be loaded.`;

  for (const token of tokens) {
    const first = await runBoardGraphQl(ctx, token, PROJECT_ITEMS_QUERY, { projectId, cursor: null }, `ProjectV2 "${projectId}"`);
    const node = first.ok && isRecord(first.data?.['node']) ? first.data['node'] : undefined;
    if (!node) {
      lastError = first.error ?? `ProjectV2 "${projectId}" was not found or is inaccessible.`;
      continue;
    }

    const field = isRecord(node['field']) ? node['field'] : undefined;
    const statusFieldId = typeof field?.['id'] === 'string' ? field['id'] : undefined;
    const fieldOpts = Array.isArray(field?.['options']) ? field['options'].filter(isRecord) : [];
    const matchedOpt = initialStatusName ? fieldOpts.find((o) => o['name'] === initialStatusName) : undefined;
    const initialStatusOptionId = typeof matchedOpt?.['id'] === 'string' ? matchedOpt['id'] : undefined;

    const existingContentIds = new Set<string>();
    let current: Record<string, unknown> | undefined = node;

    for (let page = 0; page < 50 && current; page += 1) {
      const conn = isRecord(current['items']) ? current['items'] : undefined;
      for (const item of Array.isArray(conn?.['nodes']) ? conn['nodes'].filter(isRecord) : []) {
        const content = isRecord(item['content']) ? item['content'] : undefined;
        if (typeof content?.['id'] === 'string') existingContentIds.add(content['id']);
      }
      const pageInfo = isRecord(conn?.['pageInfo']) ? conn['pageInfo'] : undefined;
      if (pageInfo?.['hasNextPage'] === true && typeof pageInfo['endCursor'] === 'string') {
        const next = await runBoardGraphQl(ctx, token, PROJECT_ITEMS_QUERY, { projectId, cursor: pageInfo['endCursor'] }, `ProjectV2 "${projectId}"`);
        current = next.ok && isRecord(next.data?.['node']) ? next.data['node'] : undefined;
      } else break;
    }

    return {
      board: {
        projectId, existingContentIds, ...(token === undefined ? {} : { token }),
        ...(statusFieldId === undefined ? {} : { statusFieldId }), ...(initialStatusOptionId === undefined ? {} : { initialStatusOptionId }),
      },
    };
  }
  return { error: lastError };
};

/** Scans paginated issues for a single `owner/repo` slug. */
export const scanRepoIssues = async (
  ctx: BoardGraphQlContext, repoSlug: string, token: string | undefined, states: readonly IssueStateFilter[], since: string | undefined,
): Promise<{ readonly issues: ReadonlyArray<{ readonly id: string; readonly number: number }>; readonly error?: string }> => {
  const [owner, name] = repoSlug.split('/');
  if (!owner || !name) return { issues: [], error: `Invalid repository slug "${repoSlug}"` };
  const issues: Array<{ readonly id: string; readonly number: number }> = [];
  let cursor: string | null = null;

  for (let page = 0; page < 50; page += 1) {
    const res = await runBoardGraphQl(ctx, token, REPO_ISSUES_QUERY, {
      owner,
      name,
      cursor,
      states,
      since: since ?? null,
    }, `repo "${repoSlug}"`);
    if (!res.ok) return { issues, ...(res.error === undefined ? {} : { error: res.error }) };

    const repoNode = isRecord(res.data?.['repository']) ? res.data['repository'] : undefined;
    const conn = repoNode && isRecord(repoNode['issues']) ? repoNode['issues'] : undefined;
    for (const node of Array.isArray(conn?.['nodes']) ? conn['nodes'].filter(isRecord) : []) {
      if (typeof node['id'] === 'string' && typeof node['number'] === 'number') issues.push({ id: node['id'], number: node['number'] });
    }
    const pageInfo = isRecord(conn?.['pageInfo']) ? conn['pageInfo'] : undefined;
    if (pageInfo?.['hasNextPage'] === true && typeof pageInfo['endCursor'] === 'string') cursor = pageInfo['endCursor'];
    else break;
  }
  return { issues };
};
