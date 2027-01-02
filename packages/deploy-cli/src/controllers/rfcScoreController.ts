import { CLI_OUTPUT_FORMAT } from '@build-once-spa/contracts/cli';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { formatRfcScoreMarkdown } from '@build-once-spa/governance/rfc';
import { createFailedResponse, createSuccessfulResponse } from '../constants/responses.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { DEPLOY_CLI_FLAGS, getOptionalFlag } from './flagUtils.ts';

const parseOptionalNumber = (raw: string | undefined): number | undefined => {
  if (raw === undefined) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
};

export const rfcScoreController = async (
  event: CliCommandEventWithDeps,
): Promise<CliResponseEnvelope> => {
  const rootDir = getOptionalFlag(event.flags, DEPLOY_CLI_FLAGS.ROOT) ?? event.cwd;
  const format = getOptionalFlag(event.flags, 'format') ?? CLI_OUTPUT_FORMAT.JSON;

  try {
    const rfcSource = getOptionalFlag(event.flags, 'rfc-source');
    const rfcRepo = getOptionalFlag(event.flags, 'rfc-repo');
    const rfcRef = getOptionalFlag(event.flags, 'ref');
    const manifestPath = getOptionalFlag(event.flags, 'manifest-path');

    const baseRef = getOptionalFlag(event.flags, 'base');
    const failUnder = parseOptionalNumber(getOptionalFlag(event.flags, 'fail-under'));
    const warnUnder = parseOptionalNumber(getOptionalFlag(event.flags, 'warn-under'));
    const aiEndpoint = getOptionalFlag(event.flags, 'ai-endpoint');

    const aiModel = getOptionalFlag(event.flags, 'ai-model');
    const markdownOut = getOptionalFlag(event.flags, 'markdown-out');
    const sarifOut = getOptionalFlag(event.flags, 'sarif-out');

    const report = await event.dependencies.runRfcScore({
      rootDir,
      ...(rfcSource !== undefined ? { rfcSource } : {}),
      ...(rfcRepo !== undefined ? { rfcRepo } : {}),
      ...(rfcRef !== undefined ? { rfcRef } : {}),
      ...(manifestPath !== undefined ? { manifestPath } : {}),
      ...(baseRef !== undefined ? { baseRef } : {}),
      allFiles: Boolean(event.flags['all']),
      ...(failUnder !== undefined ? { failUnder } : {}),
      ...(warnUnder !== undefined ? { warnUnder } : {}),
      warnOnly: Boolean(event.flags['warn-only']),
      allowFloatingRef: Boolean(event.flags['allow-floating-ref']),
      strictRemote: Boolean(event.flags['strict-remote']),
      aiAdvisory: Boolean(event.flags['ai-advisory']),
      ...(aiEndpoint !== undefined ? { aiEndpoint } : {}),
      ...(aiModel !== undefined ? { aiModel } : {}),
      ...(markdownOut !== undefined ? { markdownOut } : {}),
      ...(sarifOut !== undefined ? { sarifOut } : {}),
    });

    const rawText = format === CLI_OUTPUT_FORMAT.MARKDOWN ? formatRfcScoreMarkdown(report) : undefined;
    if (!report.ok) {
      return {
        statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
        ok: false,
        ...(rawText !== undefined ? { rawText } : {}),
        body: {
          code: HTTP_STATUS.UNPROCESSABLE_ENTITY,
          type: 'RFC Compliance Failed',
          message: `RFC compliance score ${report.score}/100 failed gate (MUST=${report.mustFindings}, threshold=${report.failUnder}).`,
          data: report,
        },
      };
    }

    const res = createSuccessfulResponse(
      `RFC compliance ${report.status.toUpperCase()} (${report.score}/100)`,
      report,
      HTTP_STATUS.OK,
    );
    return rawText ? { ...res, rawText } : res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return createFailedResponse('RFC Score Configuration Error', msg, HTTP_STATUS.BAD_REQUEST, err instanceof Error ? err.cause : undefined);
  }
};
