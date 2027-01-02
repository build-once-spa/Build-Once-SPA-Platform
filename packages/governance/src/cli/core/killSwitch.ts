import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { createGovFailure } from './responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from './types.ts';

/** Evaluates uniform `AGENTIC_KILL_SWITCH=1` guard for non-dry-run Zone 2 remote mutations (`RFC-007 Ch.02 §5.3`). */
export const checkGovernanceKillSwitch = (
  event: GovernanceCliEvent,
  operation: string,
): GovernanceCliResponse | null => {
  if (Boolean(event.flags['dry-run'])) return null;

  const raw = (event.services.resolveEnv('AGENTIC_KILL_SWITCH') ?? '').trim().toLowerCase();
  if (raw === '1' || raw === 'true' || raw === 'on') {
    return createGovFailure(
      'Kill Switch Active',
      `AGENTIC_KILL_SWITCH is active; ${operation} halted (pass --dry-run to preview).`,
      HTTP_STATUS.CONFLICT,
    );
  }

  return null;
};
