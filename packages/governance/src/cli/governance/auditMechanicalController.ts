import { auditMechanicalRuleCoverage, formatMechanicalCoverageReport } from '#rfc/mechanicalCoverageAudit.ts';
import { getOptionalFlag } from '../core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

/** Handles `build-once-gov audit-mechanical [--root <dir>] [--ref <tag>] [--rfc-source <path|url>] [--json]`. */
export const handleAuditMechanical = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const json = Boolean(event.flags['json']);

  try {
    const loadedCfg = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
    const cfg = loadedCfg.config.rfcScore;
    const rfcRef = getOptionalFlag(event.flags, 'ref') ?? cfg.rfcRef;
    const rfcSource = getOptionalFlag(event.flags, 'rfc-source');

    const loaded = await event.services.loadRfcManifest({
      rootDir,
      rfcRepo: getOptionalFlag(event.flags, 'rfc-repo') ?? cfg.rfcRepo,
      rawBaseUrl: getOptionalFlag(event.flags, 'raw-base-url') ?? cfg.rawBaseUrl,
      manifestPath: getOptionalFlag(event.flags, 'manifest-path') ?? cfg.manifestPath,
      floatingRefs: cfg.floatingRefs,
      fetchTimeoutMs: cfg.fetchTimeoutMs,
      allowFloatingRef: Boolean(event.flags['allow-floating-ref']) || true,
      warnOnly: true,
      rfcRef,
      ...(rfcSource === undefined ? {} : { rfcSource }),
    });

    const report = auditMechanicalRuleCoverage(loaded.manifest);
    const rawText = json ? undefined : formatMechanicalCoverageReport(report);

    if (!report.ok) {
      return createGovFailure(
        'Mechanical Rule Coverage Audit Failed',
        `${report.uncoveredRules.length} mechanical/AST rule(s) lack registered checks.`,
        422,
        report,
        rawText,
      );
    }

    return createGovSuccess('Mechanical rule coverage audit passed', report, 200, rawText);
  } catch (err) {
    return createGovFailure('Mechanical Coverage Audit Error', err instanceof Error ? err.message : String(err), 400);
  }
};
