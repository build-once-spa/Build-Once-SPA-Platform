import path from 'node:path';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';
import type { RfcScoreFinding } from '../rfc/types/score.ts';
import { POLYGLOT_TYPING_RULES, resolveTargetSpec } from './typingRules.ts';
import type {
  PolyglotEvaluationResult,
  PolyglotFileInput,
  ResolvedFileTypingStrictness,
  TargetSpec,
  TypingStrictnessAlias,
  TypingStrictnessInput,
  TypingZoneRule,
} from './types.ts';

const ALIAS_LEVELS: Readonly<Record<TypingStrictnessAlias, number>> = {
  permissive: 0,
  gradual: 0.5,
  strict: 1,
};

const clamp01 = (value: number): number => {
  if (!Number.isFinite(value)) return 1;
  return Math.min(1, Math.max(0, Math.round(value * 1000) / 1000));
};

const scoreZoneSpecificity = (glob: string): number => {
  const segments = glob.split('/').filter((s) => s.length > 0 && s !== '**').length;
  const literals = glob.replace(/[*?]/g, '').length;
  return segments * 100 + literals;
};

/** Normalizes a numeric, alias (`permissive`|`gradual`|`strict`), or topology strictness input to `[0, 1]`. */
export const normalizeTypingLevel = (input?: TypingStrictnessInput): number => {
  if (input === undefined) return 1;
  if (typeof input === 'number') return clamp01(input);
  if (typeof input === 'string') return ALIAS_LEVELS[input] ?? 1;
  return clamp01(input.default);
};

/** Parses a CLI `--typing-strictness` string (alias or decimal in `[0, 1]`) into a validated input. */
export const parseTypingStrictnessFlag = (raw?: string): TypingStrictnessInput | undefined => {
  if (!raw) return undefined;

  const trimmed = raw.trim().toLowerCase();
  if (trimmed === 'permissive' || trimmed === 'gradual' || trimmed === 'strict') {
    return trimmed;
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1) {
    throw new Error(`Invalid --typing-strictness "${raw}". Expected permissive, gradual, strict, or [0, 1].`);
  }

  return clamp01(parsed);
};

/** Resolves effective strictness, preview lookahead horizon, and matched zone for a single file. */
export const resolveFileTypingStrictness = (
  relPath: string,
  input?: TypingStrictnessInput,
  isChangedFile = false,
): ResolvedFileTypingStrictness => {
  const baseLevel = normalizeTypingLevel(input);
  if (input === undefined || typeof input === 'number' || typeof input === 'string') {
    return { effectiveLevel: baseLevel, previewHorizon: 0, matchedZone: null };
  }

  const normPath = relPath.replace(/\\/g, '/');
  let bestZone: TypingZoneRule | null = null;
  let bestScore = -1;

  for (const zone of input.zones ?? []) {
    if (!matchesGlobPatterns(normPath, [zone.match])) continue;
    const score = scoreZoneSpecificity(zone.match);
    if (score > bestScore) {
      bestScore = score;
      bestZone = zone;
    }
  }

  const zoneLevel = bestZone ? clamp01(bestZone.level) : baseLevel;
  const floor = input.newCodeFloor !== undefined ? clamp01(input.newCodeFloor) : 0;
  const effectiveLevel = isChangedFile ? Math.max(zoneLevel, floor) : zoneLevel;
  const previewHorizon = clamp01(input.previewHorizon ?? 0);

  return { effectiveLevel, previewHorizon, matchedZone: bestZone ? bestZone.match : null };
};

/** Evaluates polyglot monotone rules over `[0, 1]` strictness, emitting blocking and lookahead findings. */
export const evaluatePolyglotTyping = (
  files: readonly PolyglotFileInput[],
  targetInput?: TargetSpec,
  strictness?: TypingStrictnessInput,
  warnOnly = false,
): PolyglotEvaluationResult => {
  const target = resolveTargetSpec(targetInput);
  const activeRules = POLYGLOT_TYPING_RULES.filter((r) => r.languages.includes(target.language));
  const blockingFindings: RfcScoreFinding[] = [];
  const lookaheadWarnings: RfcScoreFinding[] = [];

  for (const file of files) {
    const ext = path.extname(file.relPath).toLowerCase();
    const resolved = resolveFileTypingStrictness(file.relPath, strictness, Boolean(file.isChangedFile));
    const lines = file.content.split('\n');

    for (const rule of activeRules) {
      if (!rule.extensions.includes(ext)) continue;

      const isBlockingLevel = rule.tau <= resolved.effectiveLevel;
      const isLookahead =
        !isBlockingLevel &&
        resolved.previewHorizon > 0 &&
        rule.tau <= clamp01(resolved.effectiveLevel + resolved.previewHorizon);

      if (!isBlockingLevel && !isLookahead) continue;

      for (let i = 0; i < lines.length; i += 1) {
        const lineText = lines[i] ?? '';
        rule.pattern.lastIndex = 0;
        if (!rule.pattern.test(lineText)) continue;

        const zoneSuffix = resolved.matchedZone ? ` [zone=${resolved.matchedZone}]` : '';
        const finding: RfcScoreFinding = isBlockingLevel
          ? {
              ruleId: rule.id, rfc: rule.rfc, section: rule.section, tier: 'MUST', engine: 'pattern',
              blocking: !warnOnly, file: file.relPath, line: i + 1,
              message: `${rule.title} (tau=${rule.tau.toFixed(2)} <= level=${resolved.effectiveLevel.toFixed(2)}${zoneSuffix}).`,
              why: rule.why, fixSuggestion: rule.fixSuggestion, docUrl: rule.docUrl, penalty: rule.weight,
            }
          : {
              ruleId: rule.id, rfc: rule.rfc, section: rule.section, tier: 'SHOULD', engine: 'pattern',
              blocking: false, file: file.relPath, line: i + 1,
              message: `[Lookahead Preview] ${rule.title} activates at tau=${rule.tau.toFixed(2)} (current=${resolved.effectiveLevel.toFixed(2)}, horizon=+${resolved.previewHorizon.toFixed(2)}${zoneSuffix}).`,
              why: rule.why, fixSuggestion: rule.fixSuggestion, docUrl: rule.docUrl, penalty: 0,
            };

        if (isBlockingLevel) blockingFindings.push(finding);
        else lookaheadWarnings.push(finding);
      }
    }
  }

  return { target, blockingFindings, lookaheadWarnings, findings: [...blockingFindings, ...lookaheadWarnings] };
};
