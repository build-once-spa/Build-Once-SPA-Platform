import fs from 'node:fs';
import path from 'node:path';
import { runRfcLint } from '#lint/rfcLint.ts';
import { evaluatePolyglotAndSarifFindings } from '#polyglot/scoreBridge.ts';
import { resolveTargetSpec } from '#polyglot/targetMatrix.ts';
import { applyWaiversToScoreFindings } from '#waivers/waiverScoreBridge.ts';
import { loadRfcManifest } from '../rfcManifestLoader.ts';
import {
  classifyAstViolation,
  collectComplianceFiles,
  evaluateNonAstRuleOnFile,
  matchesGlobPatterns,
  parseViolationLocation,
} from '../rfcRuleEvaluator.ts';
import { validateRfcRuleLifecycle } from '../rfcRuleLifecycle.ts';
import { RFC_RULE_TIER } from './rfcRuleTierEnums.ts';
import { createRfcFindingFromRule } from './rfcFindingFactory.ts';
import type {
  RfcRuleSpec,
  RfcScoreFinding,
  RfcScoreOptions,
  RfcScoreReport,
  RfcScoreStatus,
} from '../types/score.ts';
import { runRfcAiAdvisory } from './rfcAiAdvisory.ts';
import { attachExampleRemediations } from './rfcExamplesRemediation.ts';
import { buildExamplesContext } from './rfcExamplesResolver.ts';
import {
  buildRfcBreakdown,
  computeDeterministicPenalty,
  evaluateGraphCycleFindings,
  evaluateProductSpecFindings,
  writeRfcScoreArtifacts,
} from './rfcScoreMetrics.ts';

/** Evaluates a repository changeset against a synced executable RFC manifest and opt-in RFC-005 contract. */
export const runRfcScore = async (options: RfcScoreOptions): Promise<RfcScoreReport> => {
  const loaded = await loadRfcManifest(options);
  const { manifest } = loaded;
  const lifecycle = validateRfcRuleLifecycle(manifest);

  if (!lifecycle.ok) {
    throw new Error(`Invalid RFC manifest lifecycle metadata: ${lifecycle.errors.join('; ')}`);
  }

  const warnOnly = Boolean(options.warnOnly);
  const failUnder = options.failUnder ?? manifest.defaultThresholds.failUnder;
  const warnUnder = options.warnUnder ?? manifest.defaultThresholds.warnUnder;
  const failOnMust = options.failOnMust ?? manifest.defaultThresholds.failOnMust;

  const targetFiles = collectComplianceFiles(options);
  const targetSet = new Set(targetFiles);
  const findings: RfcScoreFinding[] = [];
  const astRuleMap = new Map<string, RfcRuleSpec>();

  for (const rule of manifest.rules) {
    if (rule.engine === 'ast' && rule.astRule) astRuleMap.set(rule.astRule, rule);
  }

  if (astRuleMap.size > 0 && (options.allFiles || targetFiles.length > 0)) {
    const lintReport = await runRfcLint({
      rootDir: options.rootDir,
      skipWaivers: true,
      ...(options.skipDirs === undefined ? {} : { skipDirs: options.skipDirs }),
      ...options.lintOptions,
    });

    for (const violation of lintReport.violations) {
      const loc = parseViolationLocation(violation);
      const inScope =
        Boolean(options.allFiles) ||
        targetSet.has(loc.file) ||
        targetFiles.some((f) => f.startsWith(`${loc.file}/`));
      if (!inScope) continue;

      const astKey = classifyAstViolation(violation);
      const rule = astKey ? astRuleMap.get(astKey) : undefined;
      if (!rule || !matchesGlobPatterns(loc.file, rule.appliesTo, rule.exclude)) continue;

      findings.push({
        ...createRfcFindingFromRule({
          rule,
          engine: 'ast',
          file: loc.file,
          line: loc.line,
          message: loc.message,
          warnOnly,
        }),
        ...(rule.examplesRef ? { examplesRef: rule.examplesRef } : {}),
      });
    }
  }

  for (const relPath of targetFiles) {
    const full = path.join(options.rootDir, relPath);
    if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) continue;
    const content = fs.readFileSync(full, 'utf8');

    for (const rule of manifest.rules) {
      if (rule.engine !== 'file-metric' && rule.engine !== 'pattern') continue;
      if (
        rule.id === 'RFC-001-DOC-WORD-BUDGET' &&
        options.docBudgetExcludeGlobs?.length &&
        matchesGlobPatterns(relPath, options.docBudgetExcludeGlobs)
      ) {
        continue;
      }
      findings.push(...evaluateNonAstRuleOnFile(rule, relPath, content, warnOnly));
    }
  }

  findings.push(...evaluateGraphCycleFindings(manifest.rules, targetFiles, options, warnOnly));
  findings.push(...evaluateProductSpecFindings(options.rootDir, warnOnly));

  const polyglotAndSarif = evaluatePolyglotAndSarifFindings(targetFiles, options, warnOnly);
  findings.push(...polyglotAndSarif.findings);

  const examplesCtx = buildExamplesContext(options, loaded);
  const advisory = await runRfcAiAdvisory(manifest.rules, targetFiles, options, examplesCtx);
  findings.push(...advisory.findings);

  const rulesById = new Map(manifest.rules.map((r) => [r.id, r]));
  const enrichedRaw = await attachExampleRemediations(findings, rulesById, examplesCtx);
  const waiverApplied = applyWaiversToScoreFindings({
    rootDir: options.rootDir,
    ...(options.waiversPath === undefined ? {} : { waiversPath: options.waiversPath }),
    ...(options.now === undefined ? {} : { now: options.now }),
    findings: enrichedRaw,
    rulesById,
  });

  const enrichedFindings = waiverApplied.findings;
  const totalPenalty = computeDeterministicPenalty(enrichedFindings, rulesById);
  const score = Math.max(0, 100 - totalPenalty);

  const mustFindings = enrichedFindings.filter((f) => f.tier === RFC_RULE_TIER.MUST && f.engine !== 'semantic').length;
  const shouldFindings = enrichedFindings.filter((f) => f.tier !== RFC_RULE_TIER.MUST && f.engine !== 'semantic').length;
  const advisoryFindings = advisory.findings.length;

  let status: RfcScoreStatus = 'pass';
  let ok = true;
  if (!waiverApplied.ok) {
    status = 'fail';
    ok = false;
  } else if (warnOnly) {
    status = enrichedFindings.length > 0 ? 'warn' : 'pass';
  } else if ((failOnMust && mustFindings > 0) || score < failUnder) {
    status = 'fail';
    ok = false;
  } else if (score < warnUnder || enrichedFindings.length > 0) {
    status = 'warn';
  }

  const mechanicalRulesTotal = manifest.rules.filter((r) => r.engine !== 'semantic').length;
  const semanticRulesTotal = manifest.rules.length - mechanicalRulesTotal;
  const resolvedTarget = options.target ? resolveTargetSpec(options.target) : undefined;

  const report: RfcScoreReport = {
    ok, status, score, failUnder, warnUnder, warnOnly,
    manifestVersion: manifest.version, manifestSource: loaded.source, manifestSourceMode: loaded.sourceMode,
    ...(resolvedTarget === undefined ? {} : { target: resolvedTarget }),
    ...(polyglotAndSarif.sarifFindingsCount > 0 ? { sarifFindingsCount: polyglotAndSarif.sarifFindingsCount } : {}),
    ...(polyglotAndSarif.polyglotCoverage === undefined ? {} : { polyglotCoverage: polyglotAndSarif.polyglotCoverage }),
    filesEvaluated: targetFiles.length, mechanicalRulesTotal, semanticRulesTotal,
    mustFindings, shouldFindings, advisoryFindings,
    ...(advisory.note === undefined ? {} : { advisoryNote: advisory.note }),
    ...(waiverApplied.waiverTelemetry === undefined ? {} : { waiverTelemetry: waiverApplied.waiverTelemetry }),
    breakdown: buildRfcBreakdown(manifest.rules, enrichedFindings), findings: enrichedFindings,
  };

  writeRfcScoreArtifacts(report, options);
  return report;
};
