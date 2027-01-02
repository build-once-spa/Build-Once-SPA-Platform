import { INVARIANT_RATCHET_MODE, isInvariantRatchetMode } from '@build-once-spa/contracts/governance';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { evaluateBundleGate } from '#validators/bundleGate.ts';
import type { BundleGateMode, BundleGateReport } from '#validators/types.ts';
import { getCsvFlag, getOptionalFlag } from '../core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

const parseMode = (raw: string | undefined): { readonly mode?: BundleGateMode; readonly error?: string } => {
  if (raw === undefined) return {};
  if (isInvariantRatchetMode(raw)) return { mode: raw };
  return { error: `--mode must be one of: ${Object.values(INVARIANT_RATCHET_MODE).join(', ')}.` };
};

const parseBudgetKb = (raw: string | undefined): number | string | undefined => {
  if (raw === undefined) return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return '--max-eager-gzip-kb must be a positive number.';
  return n;
};

const formatBundleReportText = (report: BundleGateReport): string => {
  const lines = [
    `Bundle Gate (${report.mode}): entry=${report.entry || '<none>'} eager=${report.eagerGzipKb}KB/${report.maxEagerGzipKb}KB gzip (${report.eagerChunks.length} chunks)`,
    ...report.eagerChunks.map((c) => `  - ${c.fileName}: ${c.gzipKb}KB gzip (${c.rawBytes} B raw)`),
    ...report.warnings.map((w) => `  WARN: ${w}`),
    ...report.violations.map((v) => `  FAIL: ${v}`),
  ];
  return lines.join('\n');
};

/** Handles `build-once-gov check-bundles` container eager-boot budget & module-isolation gate. */
export const handleCheckBundles = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const parsedMode = parseMode(getOptionalFlag(event.flags, 'mode'));
  if (parsedMode.error) return { ...createGovFailure('Usage Error', parsedMode.error, HTTP_STATUS.BAD_REQUEST), exitCode: 2 };

  const budgetOrErr = parseBudgetKb(getOptionalFlag(event.flags, 'max-eager-gzip-kb'));
  if (typeof budgetOrErr === 'string') return { ...createGovFailure('Usage Error', budgetOrErr, HTTP_STATUS.BAD_REQUEST), exitCode: 2 };

  const distDir = getOptionalFlag(event.flags, 'dist');
  const entry = getOptionalFlag(event.flags, 'entry');
  const manifestPath = getOptionalFlag(event.flags, 'manifest');
  const forbidEager = getCsvFlag(event.flags, 'forbid-eager');
  const requirePreload = getCsvFlag(event.flags, 'require-preload');

  const report = await evaluateBundleGate({
    rootDir,
    ...(distDir !== undefined ? { distDir } : {}),
    ...(entry !== undefined ? { entry } : {}),
    ...(manifestPath !== undefined ? { manifestPath } : {}),
    ...(budgetOrErr !== undefined ? { maxEagerGzipKb: budgetOrErr } : {}),
    ...(forbidEager !== undefined ? { forbidEager } : {}),
    ...(requirePreload !== undefined ? { requirePreload } : {}),
    ...(event.flags['allow-mock-imports'] ? { allowMockImports: true } : {}),
    ...(parsedMode.mode !== undefined ? { mode: parsedMode.mode } : {}),
  });

  const compact = Boolean(event.flags['compact']);
  const useJson = Boolean(event.flags['json']);
  const compactText = report.ok
    ? `PASS check-bundles: ${report.eagerGzipKb}KB/${report.maxEagerGzipKb}KB gzip (${report.eagerChunks.length} eager chunks)`
    : `FAIL check-bundles: ${report.violations.join('; ')}`;
  const rawText = useJson ? undefined : compact ? compactText : formatBundleReportText(report);

  if (!report.ok) {
    return {
      ...createGovFailure('Bundle Gate Failed', `Container bundle gate found ${report.violations.length} violation(s).`, HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText),
      exitCode: 1,
    };
  }
  return createGovSuccess('Container bundle gate passed', report, HTTP_STATUS.OK, rawText);
};
