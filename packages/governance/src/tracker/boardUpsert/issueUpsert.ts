import { createBoardGraphQlContext, discoverRepositories, runBoardGraphQl } from './repoDiscovery.ts';
import type { BoardGraphQlContext, BoardUpsertItemRecord, BoardUpsertOptions, BoardUpsertReport, IssueStateFilter } from './types.ts';

const PROJECT_ITEMS_QUERY = 'query($projectId:ID!,$cursor:String){node(id:$projectId){... on ProjectV2{id field(name:"Status"){... on ProjectV2SingleSelectField{id options{id name}}} items(first:100,after:$cursor){pageInfo{hasNextPage endCursor} nodes{id content{... on Issue{id}}}}}}}';
const REPO_ISSUES_QUERY = 'query($owner:String!,$name:String!,$cursor:String,$states:[IssueState!],$since:DateTime){repository(owner:$owner,name:$name){issues(first:100,after:$cursor,states:$states,filterBy:{since:$since}){pageInfo{hasNextPage endCursor} nodes{id number state}}}}';
const ADD_ITEM_MUTATION = 'mutation($projectId:ID!,$contentId:ID!){addProjectV2ItemById(input:{projectId:$projectId,contentId:$contentId}){item{id}}}';
const UPDATE_STATUS_MUTATION = 'mutation($projectId:ID!,$itemId:ID!,$fieldId:ID!,$optionId:String!){updateProjectV2ItemFieldValue(input:{projectId:$projectId,itemId:$itemId,fieldId:$fieldId,value:{singleSelectOptionId:$optionId}}){projectV2Item{id}}}';

interface LoadedProjectBoard {
  readonly projectId: string; readonly token?: string; readonly statusFieldId?: string;
  readonly initialStatusOptionId?: string; readonly existingContentIds: Set<string>;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const resolveTokenCandidates = async (options: BoardUpsertOptions, owners: readonly string[]): Promise<readonly (string | undefined)[]> => {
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

const loadProjectBoard = async (
  ctx: BoardGraphQlContext, projectId: string, tokens: readonly (string | undefined)[], initialStatusName: string | false,
): Promise<{ readonly board?: LoadedProjectBoard; readonly error?: string }> => {
  let lastError = `ProjectV2 "${projectId}" could not be loaded.`;

  for (const token of tokens) {
    const first = await runBoardGraphQl(ctx, token, PROJECT_ITEMS_QUERY, { projectId, cursor: null }, `ProjectV2 "${projectId}"`);
    const node = first.ok && isRecord(first.data?.['node']) ? first.data['node'] : undefined;
    if (!node) { lastError = first.error ?? `ProjectV2 "${projectId}" was not found or is inaccessible.`; continue; }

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

const scanRepoIssues = async (
  ctx: BoardGraphQlContext, repoSlug: string, token: string | undefined, states: readonly IssueStateFilter[], since: string | undefined,
): Promise<{ readonly issues: ReadonlyArray<{ readonly id: string; readonly number: number }>; readonly error?: string }> => {
  const [owner, name] = repoSlug.split('/');
  if (!owner || !name) return { issues: [], error: `Invalid repository slug "${repoSlug}"` };
  const issues: Array<{ readonly id: string; readonly number: number }> = [];
  let cursor: string | null = null;

  for (let page = 0; page < 50; page += 1) {
    const res = await runBoardGraphQl(ctx, token, REPO_ISSUES_QUERY, { owner, name, cursor, states, since: since ?? null }, `repo "${repoSlug}"`);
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

/** Discovers repositories, scans paginated issues, and idempotently upserts missing cards onto ProjectV2 boards. */
export const upsertIssuesToProjectBoards = async (options: BoardUpsertOptions): Promise<BoardUpsertReport> => {
  const dryRun = Boolean(options.dryRun);
  const projectIds = [...new Set(options.projectIds.map((id) => id.trim()).filter(Boolean))];
  if (projectIds.length === 0) {
    return { ok: false, dryRun, discoveredRepos: 0, scannedIssues: 0, alreadyOnBoard: 0, upserted: 0, skipped: 0, repos: [], items: [], errors: ['At least one ProjectV2 ID is required.'] };
  }

  const ctx = createBoardGraphQlContext(options);
  const discovery = await discoverRepositories(options);
  const errors = [...discovery.errors];
  const candidateTokens = await resolveTokenCandidates(options, options.owners ?? [...new Set(discovery.repos.map((r) => r.split('/')[0] ?? '').filter(Boolean))]);
  const initialStatus = options.initialStatus === false ? false : (options.initialStatus ?? 'Backlog');

  const boards: LoadedProjectBoard[] = [];
  for (const projectId of projectIds) {
    const loaded = await loadProjectBoard(ctx, projectId, candidateTokens, initialStatus);
    if (loaded.board) boards.push(loaded.board); else if (loaded.error) errors.push(loaded.error);
  }

  const states: readonly IssueStateFilter[] = options.states && options.states.length > 0 ? options.states : ['OPEN'];
  const items: BoardUpsertItemRecord[] = [];
  let scannedIssues = 0; let alreadyOnBoard = 0; let upserted = 0; let skipped = 0;

  for (const repoSlug of discovery.repos) {
    const repoToken = options.token ?? (options.getToken ? await options.getToken(repoSlug).catch(() => options.fallbackToken) : options.fallbackToken);
    const scanned = await scanRepoIssues(ctx, repoSlug, repoToken, states, options.since);
    if (scanned.error) { errors.push(scanned.error); skipped += 1; continue; }

    for (const issue of scanned.issues) {
      scannedIssues += 1;
      for (const board of boards) {
        if (board.existingContentIds.has(issue.id)) { alreadyOnBoard += 1; continue; }
        if (dryRun) {
          upserted += 1; board.existingContentIds.add(issue.id);
          items.push({ projectId: board.projectId, repo: repoSlug, issueNumber: issue.number, contentId: issue.id, dryRun: true, ...(initialStatus && board.initialStatusOptionId ? { statusSet: initialStatus } : {}) });
          continue;
        }
        const addRes = await runBoardGraphQl(ctx, board.token, ADD_ITEM_MUTATION, { projectId: board.projectId, contentId: issue.id }, `add ${repoSlug}#${issue.number}`);
        const addPayload = isRecord(addRes.data?.['addProjectV2ItemById']) ? addRes.data['addProjectV2ItemById'] : undefined;
        const itemId = addPayload && isRecord(addPayload['item']) && typeof addPayload['item']['id'] === 'string' ? addPayload['item']['id'] : undefined;
        if (!addRes.ok || !itemId) { errors.push(addRes.error ?? `Failed upserting ${repoSlug}#${issue.number}`); skipped += 1; continue; }

        const stRes = initialStatus && board.statusFieldId && board.initialStatusOptionId
          ? await runBoardGraphQl(ctx, board.token, UPDATE_STATUS_MUTATION, { projectId: board.projectId, itemId, fieldId: board.statusFieldId, optionId: board.initialStatusOptionId }, `status ${repoSlug}#${issue.number}`)
          : undefined;
        upserted += 1; board.existingContentIds.add(issue.id);
        items.push({ projectId: board.projectId, repo: repoSlug, issueNumber: issue.number, contentId: issue.id, dryRun: false, ...(stRes?.ok && initialStatus ? { statusSet: initialStatus } : {}) });
      }
    }
  }
  return { ok: errors.length === 0, dryRun, discoveredRepos: discovery.repos.length, scannedIssues, alreadyOnBoard, upserted, skipped, repos: discovery.repos, items, errors };
};
