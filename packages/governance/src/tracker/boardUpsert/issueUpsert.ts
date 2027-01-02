import {
  loadProjectBoard,
  resolveTokenCandidates,
  scanRepoIssues,
  type LoadedProjectBoard,
} from './boardUpsertLoader.ts';
import { createBoardGraphQlContext, discoverRepositories, runBoardGraphQl } from './repoDiscovery.ts';
import type {
  BoardUpsertItemRecord,
  BoardUpsertOptions,
  BoardUpsertReport,
  IssueStateFilter,
} from './types.ts';

const ADD_ITEM_MUTATION = 'mutation($projectId:ID!,$contentId:ID!){addProjectV2ItemById(input:{projectId:$projectId,contentId:$contentId}){item{id}}}';
const UPDATE_STATUS_MUTATION = 'mutation($projectId:ID!,$itemId:ID!,$fieldId:ID!,$optionId:String!){updateProjectV2ItemFieldValue(input:{projectId:$projectId,itemId:$itemId,fieldId:$fieldId,value:{singleSelectOptionId:$optionId}}){projectV2Item{id}}}';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Discovers repositories, scans paginated issues, and idempotently upserts missing cards onto ProjectV2 boards. */
export const upsertIssuesToProjectBoards = async (options: BoardUpsertOptions): Promise<BoardUpsertReport> => {
  const dryRun = Boolean(options.dryRun);
  const projectIds = [...new Set(options.projectIds.map((id) => id.trim()).filter(Boolean))];
  if (projectIds.length === 0) {
    return {
      ok: false,
      dryRun,
      discoveredRepos: 0,
      scannedIssues: 0,
      alreadyOnBoard: 0,
      upserted: 0,
      skipped: 0,
      repos: [],
      items: [],
      errors: ['At least one ProjectV2 ID is required.'],
    };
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
  let scannedIssues = 0;
  let alreadyOnBoard = 0;
  let upserted = 0;
  let skipped = 0;

  for (const repoSlug of discovery.repos) {
    const repoToken = options.token ?? (options.getToken ? await options.getToken(repoSlug).catch(() => options.fallbackToken) : options.fallbackToken);
    const scanned = await scanRepoIssues(ctx, repoSlug, repoToken, states, options.since);
    if (scanned.error) {
      errors.push(scanned.error);
      skipped += 1;
      continue;
    }

    for (const issue of scanned.issues) {
      scannedIssues += 1;
      for (const board of boards) {
        if (board.existingContentIds.has(issue.id)) {
          alreadyOnBoard += 1;
          continue;
        }
        if (dryRun) {
          upserted += 1;
          board.existingContentIds.add(issue.id);
          items.push({
            projectId: board.projectId,
            repo: repoSlug,
            issueNumber: issue.number,
            contentId: issue.id,
            dryRun: true,
            ...(initialStatus && board.initialStatusOptionId ? { statusSet: initialStatus } : {}),
          });
          continue;
        }

        const addRes = await runBoardGraphQl(ctx, board.token, ADD_ITEM_MUTATION, { projectId: board.projectId, contentId: issue.id }, `add ${repoSlug}#${issue.number}`);
        const addPayload = isRecord(addRes.data?.['addProjectV2ItemById']) ? addRes.data['addProjectV2ItemById'] : undefined;
        const itemId = addPayload && isRecord(addPayload['item']) && typeof addPayload['item']['id'] === 'string' ? addPayload['item']['id'] : undefined;
        if (!addRes.ok || !itemId) {
          errors.push(addRes.error ?? `Failed upserting ${repoSlug}#${issue.number}`);
          skipped += 1;
          continue;
        }

        const stRes = initialStatus && board.statusFieldId && board.initialStatusOptionId
          ? await runBoardGraphQl(ctx, board.token, UPDATE_STATUS_MUTATION, {
            projectId: board.projectId,
            itemId,
            fieldId: board.statusFieldId,
            optionId: board.initialStatusOptionId,
          }, `status ${repoSlug}#${issue.number}`)
          : undefined;

        upserted += 1;
        board.existingContentIds.add(issue.id);
        items.push({
          projectId: board.projectId,
          repo: repoSlug,
          issueNumber: issue.number,
          contentId: issue.id,
          dryRun: false,
          ...(stRes?.ok && initialStatus ? { statusSet: initialStatus } : {}),
        });
      }
    }
  }
  return {
    ok: errors.length === 0,
    dryRun,
    discoveredRepos: discovery.repos.length,
    scannedIssues,
    alreadyOnBoard,
    upserted,
    skipped,
    repos: discovery.repos,
    items,
    errors,
  };
};
