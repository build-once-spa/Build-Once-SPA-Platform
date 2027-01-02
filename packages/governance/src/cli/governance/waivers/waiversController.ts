import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { formatWaiverRegistrySummary, loadWaiverRegistry } from '#waivers/index.ts';
import type { WaiverRegistryResult } from '#waivers/types.ts';
import { CLI_DEFAULTS } from '#cli/core/cliDefaults.ts';
import { getOptionalFlag, getOptionalNumberFlag } from '#cli/core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '#cli/core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '#cli/core/types.ts';

const formatWaiversMarkdown = (result: WaiverRegistryResult): string => {
  const lines = [
    `## Waiver Registry Audit (${result.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL})`,
    '',
    `- **Path:** \`${result.waiversPath}\``,
    `- **Active:** ${result.telemetry.activeCount}`,
    `- **Expired:** ${result.telemetry.expiredCount}`,
    `- **Errors:** ${result.telemetry.errorCount}`,
    ...(result.telemetry.nearestExpiry ? [`- **Nearest Expiry:** \`${result.telemetry.nearestExpiry}\``] : []),
    ...(result.telemetry.owners.length > 0 ? [`- **Owners:** ${result.telemetry.owners.join(', ')}`] : []),
  ];

  if (result.activeWaivers.length > 0) {
    lines.push('', '### Active Waivers', '');
    for (const w of result.activeWaivers) {
      lines.push(`- \`${w.ruleId}\` (\`${w.scope}\`) — owner: ${w.owner}, expires: \`${w.expiresAt}\`, issue: ${w.issueUrl} — ${w.reason}`);
    }
  }

  if (result.errors.length > 0) {
    lines.push('', '### Validation / Expiry Errors', '');
    for (const err of result.errors) {
      lines.push(`- **[${err.code}]** ${err.message}`);
    }
  }

  return lines.join('\n');
};

/** Handles `build-once-gov waivers <list|audit>` for time-boxed waiver inspection and enforcement. */
export const handleWaiversCommand = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const subcommand = event.args?.[0] ?? 'audit';
  if (subcommand !== 'list' && subcommand !== 'audit') {
    return createGovFailure(
      'Invalid Subcommand',
      `Unknown waivers subcommand "${subcommand}". Expected "list" or "audit".`,
      HTTP_STATUS.BAD_REQUEST,
    );
  }

  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const waiversPath = getOptionalFlag(event.flags, 'waivers');
  const maxDays = getOptionalNumberFlag(event.flags, 'max-days');
  const format = getOptionalFlag(event.flags, 'format') ?? CLI_DEFAULTS.format;

  const result = loadWaiverRegistry({
    rootDir,
    ...(waiversPath === undefined ? {} : { waiversPath }),
    ...(maxDays === undefined ? {} : { maxDays }),
    ...(event.services.now ? { now: event.services.now() } : {}),
  });

  const rawText = event.flags['compact']
    ? formatWaiverRegistrySummary(result)
    : format === 'markdown'
      ? formatWaiversMarkdown(result)
      : undefined;

  if (subcommand === 'audit' && !result.ok) {
    return createGovFailure(
      'Waiver Audit Failed',
      `Waiver registry audit failed with ${result.errors.length} error(s) (${result.telemetry.expiredCount} expired).`,
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      result,
      rawText,
    );
  }

  return createGovSuccess(
    subcommand === 'list'
      ? `Listed ${result.telemetry.activeCount} active and ${result.telemetry.expiredCount} expired waiver(s)`
      : `Waiver registry audit passed (${result.telemetry.activeCount} active)`,
    result,
    HTTP_STATUS.OK,
    rawText,
  );
};
