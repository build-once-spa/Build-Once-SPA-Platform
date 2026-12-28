import fs from 'node:fs';
import path from 'node:path';
import {
  validateTicketCreation,
  type TicketCreationFloor,
  type TicketCreationInput,
  type TicketCreationPolicy,
} from '#tracker/index.ts';
import { getCsvFlag, getOptionalFlag, getOptionalNumberFlag } from '../core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readStringArray(obj: Record<string, unknown>, key: string): string[] | undefined {
  const raw = obj[key];
  if (!Array.isArray(raw)) return undefined;
  return raw.filter((item): item is string => typeof item === 'string');
}

function parseFloor(raw: string | undefined): TicketCreationFloor | null {
  if (!raw) return 'all';
  if (raw === 'all' || raw === 'standard' || raw === 'minimal' || raw === 'off') return raw;
  return null;
}

function loadInputFromFile(filePath: string): TicketCreationInput | string {
  if (!fs.existsSync(filePath)) return `Ticket input file not found: ${filePath}`;
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    return `Invalid JSON in ${filePath}: ${err instanceof Error ? err.message : String(err)}`;
  }
  if (!isRecord(parsed)) return `Ticket input JSON must be an object: ${filePath}`;

  const bfRaw = isRecord(parsed['boardFields']) ? parsed['boardFields'] : undefined;
  const assignees = readStringArray(parsed, 'assignees');
  const projectIds = readStringArray(parsed, 'projectIds');
  const touchedRepos = readStringArray(parsed, 'touchedRepos');
  const projectMembershipOverride = readStringArray(parsed, 'projectMembershipOverride');

  return {
    repo: typeof parsed['repo'] === 'string' ? parsed['repo'] : '',
    title: typeof parsed['title'] === 'string' ? parsed['title'] : '',
    body: typeof parsed['body'] === 'string' ? parsed['body'] : '',
    labels: readStringArray(parsed, 'labels') ?? [],
    ...(assignees === undefined ? {} : { assignees }),
    ...(projectIds === undefined ? {} : { projectIds }),
    ...(touchedRepos === undefined ? {} : { touchedRepos }),
    ...(projectMembershipOverride === undefined ? {} : { projectMembershipOverride }),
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
}

/** Handles `build-once-gov ticket-create-validate` validating ticket creation fields and ProjectV2 memberships. */
export async function handleTicketCreateValidate(event: GovernanceCliEvent): Promise<GovernanceCliResponse> {
  const floor = parseFloor(getOptionalFlag(event.flags, 'floor'));
  if (!floor) return createGovFailure('Invalid Flag Value', '--floor must be all, standard, minimal, or off.', 400);

  const inputFile = getOptionalFlag(event.flags, 'input');
  let input: TicketCreationInput;

  if (inputFile) {
    const loaded = loadInputFromFile(path.resolve(event.cwd, inputFile));
    if (typeof loaded === 'string') return createGovFailure('Invalid Ticket Input', loaded, 400);
    input = loaded;
  } else {
    const repo = getOptionalFlag(event.flags, 'repo');
    if (!repo) return createGovFailure('Missing Required Flag', 'ticket-create-validate requires --input <file> or --repo <owner/repo>.', 400);

    const bodyFile = getOptionalFlag(event.flags, 'body-file');
    const body = bodyFile ? fs.readFileSync(path.resolve(event.cwd, bodyFile), 'utf8') : (getOptionalFlag(event.flags, 'body') ?? '');
    const assignees = getCsvFlag(event.flags, 'assignees');
    const projectIds = getCsvFlag(event.flags, 'project-ids');
    const touchedRepos = getCsvFlag(event.flags, 'touched-repos');
    const override = getCsvFlag(event.flags, 'project-override');

    const status = getOptionalFlag(event.flags, 'status');
    const priority = getOptionalFlag(event.flags, 'priority');
    const roadmapTrack = getOptionalFlag(event.flags, 'track');
    const effort = getOptionalFlag(event.flags, 'effort');

    const roi = getOptionalNumberFlag(event.flags, 'roi');
    const effortPoints = getOptionalNumberFlag(event.flags, 'effort-points');
    const priorityScore = getOptionalNumberFlag(event.flags, 'priority-score');

    const hasBoardField = status !== undefined || priority !== undefined || roadmapTrack !== undefined
      || effort !== undefined || roi !== undefined || effortPoints !== undefined || priorityScore !== undefined;

    input = {
      repo,
      title: getOptionalFlag(event.flags, 'title') ?? '',
      body,
      labels: getCsvFlag(event.flags, 'labels') ?? [],
      ...(assignees === undefined ? {} : { assignees }),
      ...(projectIds === undefined ? {} : { projectIds }),
      ...(touchedRepos === undefined ? {} : { touchedRepos }),
      ...(override === undefined ? {} : { projectMembershipOverride: override }),
      ...(hasBoardField ? {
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
  }

  const policy: TicketCreationPolicy = {
    floor,
    ...(event.flags['allow-unmapped'] === true ? { allowUnmappedRepo: true } : {}),
    ...(event.flags['allow-assignees'] === true ? { allowAssignees: true } : {}),
  };

  const report = validateTicketCreation(input, policy);
  if (!report.ok) {
    return createGovFailure('Ticket Creation Policy Violation', `Ticket failed ${report.findings.length} creation floor check(s).`, 422, report);
  }

  return createGovSuccess(`Ticket creation checks passed (floor=${report.floor})`, report);
}
