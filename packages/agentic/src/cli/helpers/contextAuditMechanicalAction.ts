import fs from 'node:fs';
import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import {
  auditMechanicalRuleCoverage,
  formatMechanicalCoverageReport,
  loadRfcManifest,
} from '@build-once-spa/governance/rfc';
import {
  auditSpecVsReferenceBudgets,
  DEFAULT_SPEC_MAX_BYTES,
  DEFAULT_SPEC_MAX_LINES,
  formatSpecBudgetReport,
} from '#agentic/context/specBudgetAudit';
import { createErr, createOk, getOptionalFlag } from '../contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';

const parsePositiveInt = (raw: string | undefined, fallback: number): number => {
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

/** Handles `build-once-agentic context audit-mechanical [--root <dir>] [--manifest <path|url>] [--max-bytes <n>] [--max-lines <n>]`. */
export const handleContextAuditMechanical = async (
  event: AgenticCliEvent,
  rootDir: string,
  loaded: Awaited<ReturnType<AgenticCliEvent['services']['loadGovernanceConfig']>>,
  text: (value: string) => string | undefined,
): Promise<AgenticCliResponse> => {
  const manifestFlag = getOptionalFlag(event.flags, 'manifest');
  const rfcCfg = loaded.config.rfcScore;
  const maxBytes = parsePositiveInt(getOptionalFlag(event.flags, 'max-bytes'), DEFAULT_SPEC_MAX_BYTES);
  const maxLines = parsePositiveInt(getOptionalFlag(event.flags, 'max-lines'), DEFAULT_SPEC_MAX_LINES);

  const loadedManifest = await loadRfcManifest({
    rootDir,
    rfcRepo: rfcCfg.rfcRepo,
    rawBaseUrl: rfcCfg.rawBaseUrl,
    manifestPath: rfcCfg.manifestPath,
    floatingRefs: rfcCfg.floatingRefs,
    fetchTimeoutMs: rfcCfg.fetchTimeoutMs,
    allowFloatingRef: true,
    warnOnly: true,
    rfcRef: getOptionalFlag(event.flags, 'ref') ?? rfcCfg.rfcRef,
    ...(manifestFlag === undefined ? {} : { rfcSource: manifestFlag }),
  });

  const mechanical = auditMechanicalRuleCoverage(loadedManifest.manifest);
  const effectiveRoot = fs.existsSync(rootDir) ? rootDir : path.resolve(rootDir);
  const specBudget = auditSpecVsReferenceBudgets({ rootDir: effectiveRoot, maxBytes, maxLines });

  const ok = mechanical.ok && specBudget.ok;
  const data = { mechanical, specBudget };
  const raw = text(`${formatMechanicalCoverageReport(mechanical)}\n${formatSpecBudgetReport(specBudget)}`);

  if (!ok) {
    const failure = createErr('Mechanical or spec-budget audit failed', HTTP_STATUS.UNPROCESSABLE_ENTITY, 1, data);
    return raw === undefined ? failure : { ...failure, rawText: raw };
  }

  return createOk('Mechanical and spec-budget audit passed', data, raw);
};
