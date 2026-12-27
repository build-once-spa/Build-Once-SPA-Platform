import { resolveTargetSpec } from '../polyglot/targetMatrix.ts';
import type { TargetLanguage, TargetRuntime, TargetSpec } from '../polyglot/types.ts';
import { parseTypingStrictnessFlag } from '../polyglot/typingTopology.ts';
import { formatRfcScoreMarkdown } from '../rfc/rfcScoreFormatters.ts';
import { formatCompactRfcScore } from './compactFormatter.ts';
import { getCsvFlag, getOptionalFlag, getOptionalNumberFlag } from './flagUtils.ts';
import { createGovFailure, createGovSuccess } from './responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from './types.ts';

function resolveCliTarget(event: GovernanceCliEvent, fallback?: TargetSpec): TargetSpec | undefined {
  const rawLang = getOptionalFlag(event.flags, 'language');
  const rawRuntime = getOptionalFlag(event.flags, 'runtime');
  if (!rawLang && !rawRuntime) return fallback;

  return resolveTargetSpec({
    language: (rawLang as TargetLanguage | undefined) ?? fallback?.language,
    runtime: (rawRuntime as TargetRuntime | undefined) ?? fallback?.runtime,
  });
}

/** Handles `build-once-gov rfc-score`, including polyglot targeting, `[0, 1]` typing topology, and `--sarif-in`. */
export async function handleRfcScore(event: GovernanceCliEvent): Promise<GovernanceCliResponse> {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const format = getOptionalFlag(event.flags, 'format') ?? 'json';
  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, 'config'),
  );
  const cfg = loaded.config.rfcScore;

  try {
    const cliTarget = resolveCliTarget(
      event,
      loaded.config.target.language === 'typescript' && loaded.config.target.runtime === 'browser-modern'
        ? undefined
        : loaded.config.target,
    );
    const cliStrictness =
      parseTypingStrictnessFlag(getOptionalFlag(event.flags, 'typing-strictness')) ??
      (loaded.config.typingStrictness === 1 ? undefined : loaded.config.typingStrictness);

    const report = await event.services.runRfcScore({
      rootDir,
      rfcSource: getOptionalFlag(event.flags, 'rfc-source'),
      rfcRepo: getOptionalFlag(event.flags, 'rfc-repo') ?? cfg.rfcRepo,
      rfcRef: getOptionalFlag(event.flags, 'ref') ?? cfg.rfcRef,
      rawBaseUrl: getOptionalFlag(event.flags, 'raw-base-url') ?? cfg.rawBaseUrl,
      manifestPath: getOptionalFlag(event.flags, 'manifest-path') ?? cfg.manifestPath,
      floatingRefs: cfg.floatingRefs,
      fetchTimeoutMs: cfg.fetchTimeoutMs,
      skipDirs: loaded.config.lint.skipDirs,
      lintOptions: loaded.config.lint,
      baseRef: getOptionalFlag(event.flags, 'base') ?? cfg.baseRef,
      allFiles: Boolean(event.flags['all'] || event.flags['all-files']) || cfg.allFiles,
      failUnder: getOptionalNumberFlag(event.flags, 'fail-under') ?? cfg.failUnder,
      warnUnder: getOptionalNumberFlag(event.flags, 'warn-under') ?? cfg.warnUnder,
      failOnMust: cfg.failOnMust,
      warnOnly: Boolean(event.flags['warn-only']),
      allowFloatingRef: Boolean(event.flags['allow-floating-ref']),
      strictRemote: Boolean(event.flags['strict-remote']),
      aiAdvisory: Boolean(event.flags['ai-advisory']),
      aiEndpoint: getOptionalFlag(event.flags, 'ai-endpoint') ?? cfg.aiEndpoint,
      aiModel: getOptionalFlag(event.flags, 'ai-model') ?? cfg.aiModel,
      markdownOut: getOptionalFlag(event.flags, 'markdown-out'),
      sarifOut: getOptionalFlag(event.flags, 'sarif-out'),
      target: cliTarget,
      typingStrictness: cliStrictness,
      sarifIn: getCsvFlag(event.flags, 'sarif-in'),
    });

    const rawText = event.flags['compact']
      ? formatCompactRfcScore(report)
      : (format === 'markdown' ? formatRfcScoreMarkdown(report) : undefined);
    if (!report.ok) {
      return createGovFailure(
        'RFC Compliance Failed',
        `RFC compliance score ${report.score}/100 failed gate (MUST=${report.mustFindings}, threshold=${report.failUnder}).`,
        422,
        report,
        rawText,
      );
    }

    return createGovSuccess(
      `RFC compliance ${report.status.toUpperCase()} (${report.score}/100)`,
      report,
      200,
      rawText,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return createGovFailure('RFC Score Configuration Error', msg, 400);
  }
}
