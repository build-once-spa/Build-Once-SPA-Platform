import { isEnforcementSeverity } from '@build-once-spa/contracts/governance';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import path from 'node:path';
import {
  isTicketCreationFloor,
  TICKET_CREATION_FLOOR,
  validateTicketCreation,
  type TaskSoftCapMode,
  type TaskSoftCapPolicy,
  type TicketCreationFloor,
  type TicketCreationInput,
  type TicketCreationPolicy,
} from '#tracker/index.ts';
import { getOptionalFlag, getOptionalNumberFlag } from '../core/flagUtils.ts';
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import { CLI_ERROR_TYPE, createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliFlags, GovernanceCliResponse } from '../core/types.ts';
import { buildTicketInputFromFlags, loadTicketInputFromFile } from './ticketCreationInput.ts';

const parseFloor = (raw: string | undefined): TicketCreationFloor | null => {
  if (!raw) return TICKET_CREATION_FLOOR.ALL;
  return isTicketCreationFloor(raw) ? raw : null;
};

const parseSoftCapMode = (raw: string | undefined): TaskSoftCapMode | undefined | null => {
  if (!raw) return undefined;
  return isEnforcementSeverity(raw) ? raw : null;
};

const parseSoftCapPolicy = (flags: GovernanceCliFlags): TaskSoftCapPolicy | null => {
  const mode = parseSoftCapMode(getOptionalFlag(flags, 'soft-cap-mode'));
  if (mode === null) return null;

  const storyThresholdPoints = getOptionalNumberFlag(flags, 'story-max-points');
  const storyThresholdRepos = getOptionalNumberFlag(flags, 'story-max-repos');
  const epicThresholdPoints = getOptionalNumberFlag(flags, 'epic-max-points');
  const epicThresholdRepos = getOptionalNumberFlag(flags, 'epic-max-repos');

  return {
    ...(mode === undefined ? {} : { mode }),
    ...(storyThresholdPoints === undefined ? {} : { storyThresholdPoints }),
    ...(storyThresholdRepos === undefined ? {} : { storyThresholdRepos }),
    ...(epicThresholdPoints === undefined ? {} : { epicThresholdPoints }),
    ...(epicThresholdRepos === undefined ? {} : { epicThresholdRepos }),
  };
};

/** Handles `build-once-gov ticket-create-validate` validating ticket creation fields, ProjectV2 memberships, and task soft caps. */
export const handleTicketCreateValidate = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const floor = parseFloor(getOptionalFlag(event.flags, GOV_CLI_FLAG.FLOOR));
  if (!floor) return createGovFailure('Invalid Flag Value', '--floor must be all, standard, minimal, or off.', HTTP_STATUS.BAD_REQUEST);
  const softCap = parseSoftCapPolicy(event.flags);
  if (!softCap) return createGovFailure('Invalid Flag Value', '--soft-cap-mode must be off, warn, or enforce.', HTTP_STATUS.BAD_REQUEST);

  const inputFile = getOptionalFlag(event.flags, 'input');
  let input: TicketCreationInput;
  if (inputFile) {
    const loaded = loadTicketInputFromFile(path.resolve(event.cwd, inputFile));
    if (typeof loaded === 'string') return createGovFailure('Invalid Ticket Input', loaded, HTTP_STATUS.BAD_REQUEST);
    input = loaded;
  } else {
    const repo = getOptionalFlag(event.flags, GOV_CLI_FLAG.REPO);
    if (!repo) return createGovFailure(CLI_ERROR_TYPE.MISSING_REQUIRED_FLAG, 'ticket-create-validate requires --input <file> or --repo <owner/repo>.', HTTP_STATUS.BAD_REQUEST);
    input = buildTicketInputFromFlags(event.flags, event.cwd, repo);
  }

  const policy: TicketCreationPolicy = {
    floor,
    ...(event.flags['allow-unmapped'] === true ? { allowUnmappedRepo: true } : {}),
    ...(event.flags['allow-assignees'] === true ? { allowAssignees: true } : {}),
    ...(Object.keys(softCap).length > 0 ? { softCap } : {}),
  };
  const report = validateTicketCreation(input, policy);
  if (!report.ok) return createGovFailure('Ticket Creation Policy Violation', `Ticket failed ${report.findings.length} creation floor check(s).`, HTTP_STATUS.UNPROCESSABLE_ENTITY, report);
  return createGovSuccess(`Ticket creation checks passed (floor=${report.floor})`, report);
};
