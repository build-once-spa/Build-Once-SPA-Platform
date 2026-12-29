import fs from 'node:fs';
import path from 'node:path';
import type { TicketCreationInput } from '#tracker/index.ts';
import { getCsvFlag, getOptionalFlag, getOptionalNumberFlag } from '../core/flagUtils.ts';
import type { GovernanceCliFlags } from '../core/types.ts';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readStringArray = (obj: Record<string, unknown>, key: string): string[] | undefined =>
  Array.isArray(obj[key]) ? obj[key].filter((item): item is string => typeof item === 'string') : undefined;

const readOptionalNumber = (obj: Record<string, unknown>, key: string): number | undefined =>
  typeof obj[key] === 'number' && Number.isFinite(obj[key]) ? obj[key] : undefined;

/** Loads and normalizes a `TicketCreationInput` payload from a JSON file path. */
export const loadTicketInputFromFile = (filePath: string): TicketCreationInput | string => {
  if (!fs.existsSync(filePath)) return `Ticket input file not found: ${filePath}`;
  let parsed: unknown;
  try { parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')); }
  catch (err) { return `Invalid JSON in ${filePath}: ${err instanceof Error ? err.message : String(err)}`; }
  if (!isRecord(parsed)) return `Ticket input JSON must be an object: ${filePath}`;

  const bfRaw = isRecord(parsed['boardFields']) ? parsed['boardFields'] : undefined;
  const assignees = readStringArray(parsed, 'assignees');
  const projectIds = readStringArray(parsed, 'projectIds');
  const touchedRepos = readStringArray(parsed, 'touchedRepos');
  const projectMembershipOverride = readStringArray(parsed, 'projectMembershipOverride');

  const repoCount = readOptionalNumber(parsed, 'repoCount');
  const acceptanceCriteriaCount = readOptionalNumber(parsed, 'acceptanceCriteriaCount');
  const phaseCount = readOptionalNumber(parsed, 'phaseCount');
  const childIssueCount = readOptionalNumber(parsed, 'childIssueCount');

  return {
    repo: typeof parsed['repo'] === 'string' ? parsed['repo'] : '',
    title: typeof parsed['title'] === 'string' ? parsed['title'] : '',
    body: typeof parsed['body'] === 'string' ? parsed['body'] : '',
    labels: readStringArray(parsed, 'labels') ?? [],
    ...(assignees === undefined ? {} : { assignees }),
    ...(projectIds === undefined ? {} : { projectIds }),
    ...(touchedRepos === undefined ? {} : { touchedRepos }),
    ...(projectMembershipOverride === undefined ? {} : { projectMembershipOverride }),
    ...(repoCount === undefined ? {} : { repoCount }),
    ...(acceptanceCriteriaCount === undefined ? {} : { acceptanceCriteriaCount }),
    ...(phaseCount === undefined ? {} : { phaseCount }),
    ...(childIssueCount === undefined ? {} : { childIssueCount }),
    ...(bfRaw ? {
      boardFields: {
        ...(typeof bfRaw['status'] === 'string' ? { status: bfRaw['status'] } : {}),
        ...(typeof bfRaw['priority'] === 'string' ? { priority: bfRaw['priority'] } : {}),
        ...(typeof bfRaw['roadmapTrack'] === 'string' ? { roadmapTrack: bfRaw['roadmapTrack'] } : {}),
        ...(typeof bfRaw['effort'] === 'string' ? { effort: bfRaw['effort'] } : {}),
        ...(typeof bfRaw['roi'] === 'number' ? { roi: bfRaw['roi'] } : {}),
        ...(typeof bfRaw['effortPoints'] === 'number' ? { effortPoints: bfRaw['effortPoints'] } : {}),
        ...(typeof bfRaw['priorityScore'] === 'number' ? { priorityScore: bfRaw['priorityScore'] } : {}),
      },
    } : {}),
  };
};

/** Builds a `TicketCreationInput` from inline CLI flags. */
export const buildTicketInputFromFlags = (flags: GovernanceCliFlags, cwd: string, repo: string): TicketCreationInput => {
  const bodyFile = getOptionalFlag(flags, 'body-file');
  const body = bodyFile ? fs.readFileSync(path.resolve(cwd, bodyFile), 'utf8') : (getOptionalFlag(flags, 'body') ?? '');
  const assignees = getCsvFlag(flags, 'assignees');
  const projectIds = getCsvFlag(flags, 'project-ids');
  const touchedRepos = getCsvFlag(flags, 'touched-repos');
  const override = getCsvFlag(flags, 'project-override');

  const status = getOptionalFlag(flags, 'status');
  const priority = getOptionalFlag(flags, 'priority');
  const roadmapTrack = getOptionalFlag(flags, 'track');
  const effort = getOptionalFlag(flags, 'effort');

  const roi = getOptionalNumberFlag(flags, 'roi');
  const effortPoints = getOptionalNumberFlag(flags, 'effort-points');
  const priorityScore = getOptionalNumberFlag(flags, 'priority-score');
  const hasBoard = status !== undefined || priority !== undefined || roadmapTrack !== undefined
    || effort !== undefined || roi !== undefined || effortPoints !== undefined || priorityScore !== undefined;

  return {
    repo,
    title: getOptionalFlag(flags, 'title') ?? '',
    body,
    labels: getCsvFlag(flags, 'labels') ?? [],
    ...(assignees === undefined ? {} : { assignees }),
    ...(projectIds === undefined ? {} : { projectIds }),
    ...(touchedRepos === undefined ? {} : { touchedRepos }),
    ...(override === undefined ? {} : { projectMembershipOverride: override }),
    ...(hasBoard ? {
      boardFields: {
        ...(status === undefined ? {} : { status }),
        ...(priority === undefined ? {} : { priority }),
        ...(roadmapTrack === undefined ? {} : { roadmapTrack }),
        ...(effort === undefined ? {} : { effort }),
        ...(roi === undefined ? {} : { roi }),
        ...(effortPoints === undefined ? {} : { effortPoints }),
        ...(priorityScore === undefined ? {} : { priorityScore }),
      },
    } : {}),
  };
};
