import fsp from 'node:fs/promises';
import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { createFailedResponse, createSuccessfulResponse } from '../constants/responses.ts';
import { DEPLOY_CLI_FLAGS, getOptionalFlag, getRequiredFlag } from '../controllers/flagUtils.ts';
import type { CliCommandEventWithDeps, CliResponseEnvelope } from '../types/dependencies.ts';
import { QUALIFY_VIEWPORTS } from './qualifyDefaults.ts';
import { formatQualifyMarkdown } from './qualifyScorecard.ts';
import type { QualifyViewportName } from './types.ts';

const VALID_VIEWPORTS = Object.keys(QUALIFY_VIEWPORTS);

const parseCsv = (raw: string | undefined): string[] | undefined => {
  if (!raw) return undefined;
  const items = raw.split(',').map((s) => s.trim()).filter((s) => s.length > 0);
  return items.length > 0 ? items : undefined;
};

const isViewportName = (value: string): value is QualifyViewportName => VALID_VIEWPORTS.includes(value);

const parseViewports = (raw: string | undefined): { ok: true; value?: QualifyViewportName[] } | { ok: false; message: string } => {
  const list = parseCsv(raw);
  if (!list) return { ok: true };

  const resolved: QualifyViewportName[] = [];
  for (const item of list) {
    if (!isViewportName(item)) {
      return { ok: false, message: `Invalid --viewports entry "${item}". Expected one of: ${VALID_VIEWPORTS.join(', ')}.` };
    }
    resolved.push(item);
  }
  return { ok: true, value: resolved };
};

const usageError = (message: string): CliResponseEnvelope<undefined> => {
  return { ...createFailedResponse('Invalid Request', message, HTTP_STATUS.BAD_REQUEST), exitCode: 2 };
};

/** Executes `build-once-deploy qualify` and returns exitCode 0 (pass), 1 (violations), or 2 (usage error). */
export const qualifyController = async (event: CliCommandEventWithDeps): Promise<CliResponseEnvelope> => {
  const url = getRequiredFlag(event.flags, 'url');
  if (!url) return usageError('qualify requires --url flag.');

  try {
    new URL(url);
  } catch {
    return usageError(`Invalid --url "${url}". Expected a valid http(s) URL.`);
  }

  const vpParsed = parseViewports(getOptionalFlag(event.flags, 'viewports'));
  if (!vpParsed.ok) return usageError(vpParsed.message);

  const timeoutRaw = getOptionalFlag(event.flags, 'timeout-ms');
  let timeoutMs: number | undefined;
  if (timeoutRaw !== undefined) {
    if (!/^\d+$/.test(timeoutRaw) || Number(timeoutRaw) < 1000) return usageError('--timeout-ms must be an integer >= 1000.');
    timeoutMs = Number(timeoutRaw);
  }

  const distDirRaw = getOptionalFlag(event.flags, 'dist-dir');
  const markdownOut = getOptionalFlag(event.flags, 'markdown-out');
  const routes = parseCsv(getOptionalFlag(event.flags, 'routes'));
  const allowMockPatterns = parseCsv(getOptionalFlag(event.flags, 'allow-mocks'));
  const expectedSha = getOptionalFlag(event.flags, 'expected-sha');

  const report = await event.dependencies.runQualify({
    url,
    ...(routes ? { routes } : {}),
    ...(vpParsed.value ? { viewports: vpParsed.value } : {}),
    ...(distDirRaw ? { distDir: path.resolve(event.cwd, distDirRaw) } : {}),
    ...(expectedSha ? { expectedSha } : {}),
    ...(allowMockPatterns ? { allowMockPatterns } : {}),
    ...(timeoutMs !== undefined ? { timeoutMs } : {}),
  });

  const markdown = formatQualifyMarkdown(report);
  if (markdownOut) {
    const outPath = path.resolve(event.cwd, markdownOut);
    await fsp.mkdir(path.dirname(outPath), { recursive: true });
    await fsp.writeFile(outPath, `${markdown}\n`, 'utf8');
  }

  const rawText = event.flags[DEPLOY_CLI_FLAGS.JSON] ? undefined : markdown;
  if (!report.ok) {
    return {
      statusCode: HTTP_STATUS.UNPROCESSABLE_ENTITY,
      ok: false,
      exitCode: 1,
      ...(rawText !== undefined ? { rawText } : {}),
      body: {
        code: HTTP_STATUS.UNPROCESSABLE_ENTITY,
        type: 'Qualification Failed',
        message: `Release qualification failed with ${report.totalViolations} violation(s).`,
        data: report,
      },
    };
  }

  const res = createSuccessfulResponse('Release qualification passed', report, HTTP_STATUS.OK);
  return { ...res, exitCode: 0, ...(rawText !== undefined ? { rawText } : {}) };
};
