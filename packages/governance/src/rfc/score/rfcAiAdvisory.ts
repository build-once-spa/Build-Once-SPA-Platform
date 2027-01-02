import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { readGovernanceEnv } from '#config/defaults/envDefaults.ts';
import { DEFAULT_RFC_SOURCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { matchesGlobPatterns } from '../rfcRuleEvaluator.ts';
import { createRfcFindingFromRule } from './rfcFindingFactory.ts';
import { RFC_RULE_TIER } from './rfcRuleTierEnums.ts';
import type {
  RfcFetchLike,
  RfcRuleSpec,
  RfcScoreFinding,
  RfcScoreOptions,
} from '../types/score.ts';
import { buildCompactAdvisoryPrompt, extractAdvisoryItems } from './rfcAiAdvisoryPrompt.ts';
import { formatCompactExampleForPrompt } from './rfcExamplesParser.ts';
import { resolveRuleExamples, type ExamplesResolutionContext } from './rfcExamplesResolver.ts';

/** Result of the strictly advisory, non-blocking semantic RFC review pass (RFC-001 §10.5 FM-2). */
export interface RfcAiAdvisoryResult {
  readonly findings: readonly RfcScoreFinding[];
  readonly note?: string;
}

/** Runs optional AI semantic advisory review; failures degrade non-blockingly per FM-2. */
export const runRfcAiAdvisory = async (
  rules: readonly RfcRuleSpec[],
  files: readonly string[],
  options: RfcScoreOptions,
  examplesCtx?: ExamplesResolutionContext,
): Promise<RfcAiAdvisoryResult> => {
  const semanticRules = rules.filter((r) => r.engine === 'semantic');
  if (!options.aiAdvisory || semanticRules.length === 0) return { findings: [] };

  const envFn = options.resolveEnv ?? readGovernanceEnv;
  const token = options.aiToken ?? envFn('RFC_AI_TOKEN') ?? envFn('GITHUB_TOKEN');
  if (!token) {
    return {
      findings: [],
      note: 'AI advisory skipped (no RFC_AI_TOKEN or GITHUB_TOKEN present; deterministic gate unaffected per FM-2).',
    };
  }

  const matchedFiles = files.filter((f) =>
    semanticRules.some((r) => matchesGlobPatterns(f, r.appliesTo, r.exclude)),
  );
  if (matchedFiles.length === 0) return { findings: [] };

  const examplesByRuleId = new Map<string, string>();
  if (examplesCtx) {
    for (const rule of semanticRules) {
      if (!rule.examplesRef) continue;
      const res = await resolveRuleExamples(rule.examplesRef, rule.id, examplesCtx);
      if (res.ok) {
        examplesByRuleId.set(
          rule.id,
          formatCompactExampleForPrompt({
            rawSection: res.rawSection,
            ...(res.badSnippet === undefined ? {} : { badSnippet: res.badSnippet }),
            ...(res.goodSnippet === undefined ? {} : { goodSnippet: res.goodSnippet }),
          }),
        );
      }
    }
  }

  const endpoint = options.aiEndpoint ?? DEFAULT_RFC_SOURCE_CONFIG.aiEndpoint;
  const model = options.aiModel ?? DEFAULT_RFC_SOURCE_CONFIG.aiModel;
  const fetchImpl: RfcFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetchImpl(endpoint, {
      method: HTTP_METHOD.POST,
      signal: controller.signal,
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': CONTENT_TYPE.JSON,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [
          { role: 'system', content: 'You are a concise RFC compliance reviewer emitting strict JSON.' },
          { role: 'user', content: buildCompactAdvisoryPrompt(semanticRules, options.rootDir, matchedFiles, examplesByRuleId) },
        ],
      }),
    });

    if (!res.ok) {
      return {
        findings: [],
        note: `AI advisory skipped (HTTP ${res.status} from ${endpoint}; deterministic gate unaffected per FM-2).`,
      };
    }

    const ruleMap = new Map(semanticRules.map((r) => [r.id, r]));
    const items = extractAdvisoryItems(await res.text());
    const findings: RfcScoreFinding[] = [];

    for (const item of items) {
      const rule = item.ruleId ? ruleMap.get(item.ruleId) : undefined;
      if (!rule || !item.file || !item.message) continue;

      findings.push({
        ...createRfcFindingFromRule({
          rule,
          tier: RFC_RULE_TIER.SHOULD,
          engine: 'semantic',
          blocking: false,
          file: item.file,
          line: Math.max(1, Number(item.line ?? 1)),
          message: `[Advisory] ${item.message}`,
          fixSuggestion: item.fixSuggestion || rule.fixSuggestion,
          penalty: 0,
          warnOnly: true,
        }),
        ...(rule.examplesRef ? { examplesRef: rule.examplesRef } : {}),
      });
    }

    return { findings };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      findings: [],
      note: `AI advisory failed open (${msg}; deterministic gate unaffected per FM-2).`,
    };
  } finally {
    clearTimeout(timer);
  }
};
