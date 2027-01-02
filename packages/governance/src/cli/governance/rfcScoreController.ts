import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { resolvePolyglotIngestOptions } from '#polyglot/ingest/ingestSpecs.ts';
import { isSupportedRuntimeForLanguage, resolveTargetSpec } from '#polyglot/targetMatrix.ts';
import type { TargetLanguage, TargetSpec } from '#polyglot/types.ts';
import { parseTypingStrictnessFlag } from '#polyglot/typingTopology.ts';
import { formatRfcScoreMarkdown } from '#rfc/score/rfcScoreFormatters.ts';
import { CLI_DEFAULTS } from '../core/cliDefaults.ts';
import { formatCompactRfcScore } from '../core/compactFormatter.ts';
import { getCsvFlag, getOptionalFlag, getOptionalNumberFlag } from '../core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

const TARGET_LANGUAGES: readonly TargetLanguage[] = [
  'typescript',
  'javascript',
  'python',
  'csharp-aspnet',
  'cpp',
];

const isTargetLanguage = (value: string): value is TargetLanguage => {
  return TARGET_LANGUAGES.some((lang) => lang === value);
};

const resolveCliRuntimeTarget = (event: GovernanceCliEvent, fallback?: TargetSpec): TargetSpec | undefined => {
  const rawLang = getOptionalFlag(event.flags, 'language');
  const rawRuntime = getOptionalFlag(event.flags, 'runtime');
  if (!rawLang && !rawRuntime) return fallback;

  const language: TargetLanguage | undefined = rawLang === undefined
    ? fallback?.language
    : isTargetLanguage(rawLang)
      ? rawLang
      : (() => { throw new Error(`Unsupported language "${rawLang}". Allowed: ${TARGET_LANGUAGES.join(', ')}.`); })();

  if (rawRuntime === undefined) {
    return resolveTargetSpec({
      ...(language === undefined ? {} : { language }),
      ...(fallback?.runtime === undefined ? {} : { runtime: fallback.runtime }),
    });
  }

  const targetLang = language ?? 'typescript';
  if (!isSupportedRuntimeForLanguage(targetLang, rawRuntime)) {
    throw new Error(`Unsupported runtime "${rawRuntime}" for language "${targetLang}".`);
  }

  return resolveTargetSpec({
    ...(language === undefined ? {} : { language }),
    runtime: rawRuntime,
  });
};

/** Handles `build-once-gov rfc-score`, including polyglot targeting, `[0, 1]` typing topology, and `--sarif-in`. */
export const handleRfcScore = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const format = getOptionalFlag(event.flags, 'format') ?? CLI_DEFAULTS.format;
  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, 'config'),
  );
  const cfg = loaded.config.rfcScore;

  try {
    const cliTarget = resolveCliRuntimeTarget(
      event,
      loaded.config.target.language === 'typescript' && loaded.config.target.runtime === 'browser-modern'
        ? undefined
        : loaded.config.target,
    );
    const cliStrictness =
      parseTypingStrictnessFlag(getOptionalFlag(event.flags, 'typing-strictness')) ??
      (loaded.config.typingStrictness === 1 ? undefined : loaded.config.typingStrictness);

    const rfcSource = getOptionalFlag(event.flags, 'rfc-source');
    const markdownOut = getOptionalFlag(event.flags, 'markdown-out');
    const sarifOut = getOptionalFlag(event.flags, 'sarif-out');
    const ingest = resolvePolyglotIngestOptions(
      getCsvFlag(event.flags, 'sarif'),
      getCsvFlag(event.flags, 'sarif-in'),
      getCsvFlag(event.flags, 'coverage'),
      getCsvFlag(event.flags, 'linter'),
      cfg,
    );

    const report = await event.services.runRfcScore({
      rootDir,
      ...(rfcSource === undefined ? {} : { rfcSource }),
      rfcRepo: getOptionalFlag(event.flags, 'rfc-repo') ?? cfg.rfcRepo,
      rfcRef: getOptionalFlag(event.flags, 'ref') ?? cfg.rfcRef,
      rawBaseUrl: getOptionalFlag(event.flags, 'raw-base-url') ?? cfg.rawBaseUrl,
      manifestPath: getOptionalFlag(event.flags, 'manifest-path') ?? cfg.manifestPath,
      floatingRefs: cfg.floatingRefs,
      fetchTimeoutMs: cfg.fetchTimeoutMs,
      skipDirs: loaded.config.lint.skipDirs,
      ...(loaded.config.docBudget.excludeGlobs.length > 0
        ? { docBudgetExcludeGlobs: loaded.config.docBudget.excludeGlobs }
        : {}),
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
      ...(markdownOut === undefined ? {} : { markdownOut }),
      ...(sarifOut === undefined ? {} : { sarifOut }),
      ...(cliTarget === undefined ? {} : { target: cliTarget }),
      ...(cliStrictness === undefined ? {} : { typingStrictness: cliStrictness }),
      ...(ingest.sarifIn === undefined ? {} : { sarifIn: ingest.sarifIn }),
      ...(ingest.coverageIn === undefined ? {} : {
        coverageIn: ingest.coverageIn,
        coverageMinLines: loaded.config.coverage.minLines,
        coverageMinBranches: loaded.config.coverage.minBranches,
      }),
      ...(ingest.lintersIn === undefined ? {} : { lintersIn: ingest.lintersIn }),
      resolveEnv: event.services.resolveEnv,
    });

    const rawText = event.flags['compact']
      ? formatCompactRfcScore(report)
      : (format === 'markdown' ? formatRfcScoreMarkdown(report) : undefined);
    if (!report.ok) {
      return createGovFailure(
        'RFC Compliance Failed',
        `RFC compliance score ${report.score}/100 failed gate (MUST=${report.mustFindings}, threshold=${report.failUnder}).`,
        HTTP_STATUS.UNPROCESSABLE_ENTITY,
        report,
        rawText,
      );
    }

    return createGovSuccess(
      `RFC compliance ${report.status.toUpperCase()} (${report.score}/100)`,
      report, HTTP_STATUS.OK, rawText,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return createGovFailure(
      'RFC Score Configuration Error', msg, HTTP_STATUS.BAD_REQUEST, undefined, undefined,
      err instanceof Error ? err.cause : undefined,
    );
  }
};
