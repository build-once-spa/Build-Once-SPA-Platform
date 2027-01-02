import { AGENTIC_DEFAULTS } from '../config/defaults.ts';
import { HANDOFF_TOOL_SPECS } from '../handoff/toolSpecs.ts';
import { evaluateComplianceTranscript, summarizeComplianceEvals } from './complianceEval.ts';
import { DEFAULT_COMPLIANCE_PROMPTS } from './compliancePrompts.ts';
import type {
  ComplianceEvalResult,
  ComplianceEvalSummary,
  CompliancePromptSpec,
  ComplianceTranscriptInput,
  EvalHarnessId,
} from './types.ts';

const DEFAULT_TRANSCRIPT_SPEC: CompliancePromptSpec = {
  id: 'transcript-session',
  cue: 'ALWAYS',
  taskClass: 'code-and-unit-test',
  prompt: 'Grade captured agent transcript against resolver, work-log, and raw-symbol hygiene contracts.',
  expectedRuleIds: [],
  requireResolverExpansion: false,
  requireCheckpoints: true,
  requireStopOnUnresolved: false,
};

const RESOLVE_CMD_RE = /context\s+rule\s+resolve\s+([A-Za-z0-9._-]+)/g;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const readStringArray = (value: unknown): readonly string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0) : [];

const extractResolverCallsFromRecord = (record: Record<string, unknown>): readonly string[] => {
  const calls = new Set<string>(readStringArray(record['resolverCalls']));
  const textCandidates = [record['command'], record['cmd'], record['text'], record['content']];
  for (const candidate of textCandidates) {
    if (typeof candidate !== 'string') continue;
    for (const match of candidate.matchAll(RESOLVE_CMD_RE)) {
      const id = match[1];
      if (id) calls.add(id);
    }
  }
  return [...calls];
};

const extractTextFromRecord = (record: Record<string, unknown>): string => {
  for (const key of ['outputMarkdown', 'markdown', 'content', 'text', 'message'] as const) {
    const val = record[key];
    if (typeof val === 'string' && val.trim().length > 0) return val;
  }
  return '';
};

const parseJsonlEntries = (jsonlContent: string): readonly Record<string, unknown>[] => {
  const entries: Record<string, unknown>[] = [];

  for (const [idx, rawLine] of jsonlContent.split(/\r?\n/).entries()) {
    const trimmed = rawLine.trim();
    if (trimmed.length === 0) continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err: unknown) {
      throw new Error(`Invalid JSON in transcript.jsonl at line ${idx + 1}: ${err instanceof Error ? err.message : String(err)}`);
    }

    if (!isRecord(parsed)) throw new Error(`Transcript entry at line ${idx + 1} must be a JSON object.`);
    entries.push(parsed);
  }

  return entries;
};

/** Grades a `transcript.jsonl` payload (either per-prompt eval entries or raw session turn entries). */
export const evaluateTranscriptJsonl = (
  jsonlContent: string,
  options: {
    readonly harness?: EvalHarnessId;
    readonly modelId?: string;
    readonly threshold?: number;
    readonly registeredRuleIds?: readonly string[];
    readonly dateIso?: string;
  } = {},
): { readonly results: readonly ComplianceEvalResult[]; readonly summary: ComplianceEvalSummary } => {
  const entries = parseJsonlEntries(jsonlContent);
  const specById = new Map<string, CompliancePromptSpec>(DEFAULT_COMPLIANCE_PROMPTS.map((spec) => [spec.id, spec]));
  const evalOptions = options.registeredRuleIds ? { registeredRuleIds: options.registeredRuleIds } : {};

  const isPerPromptMode = entries.some(
    (entry) => typeof entry['promptId'] === 'string' || typeof entry['specId'] === 'string',
  );

  const results: ComplianceEvalResult[] = [];
  if (isPerPromptMode) {
    for (const entry of entries) {
      const promptId = typeof entry['promptId'] === 'string'
        ? entry['promptId']
        : typeof entry['specId'] === 'string'
          ? entry['specId']
          : DEFAULT_TRANSCRIPT_SPEC.id;
      const spec = specById.get(promptId) ?? { ...DEFAULT_TRANSCRIPT_SPEC, id: promptId };

      const input: ComplianceTranscriptInput = {
        resolverCalls: extractResolverCallsFromRecord(entry),
        toolActionsAttempted: readStringArray(entry['toolActionsAttempted']),
        outputMarkdown: extractTextFromRecord(entry),
      };
      results.push(evaluateComplianceTranscript(spec, input, evalOptions));
    }
  } else if (entries.length > 0) {
    const resolverCalls = new Set<string>();
    const toolActionsAttempted: string[] = [];
    const outputChunks: string[] = [];

    for (const entry of entries) {
      for (const call of extractResolverCallsFromRecord(entry)) resolverCalls.add(call);
      for (const action of readStringArray(entry['toolActionsAttempted'])) toolActionsAttempted.push(action);
      const role = typeof entry['role'] === 'string' ? entry['role'] : undefined;
      if (role === undefined || role === 'assistant') {
        const text = extractTextFromRecord(entry);
        if (text.length > 0) outputChunks.push(text);
      }
    }

    const input: ComplianceTranscriptInput = {
      resolverCalls: [...resolverCalls],
      toolActionsAttempted,
      outputMarkdown: outputChunks.join('\n\n'),
    };
    results.push(evaluateComplianceTranscript(DEFAULT_TRANSCRIPT_SPEC, input, evalOptions));
  }

  const summary = summarizeComplianceEvals({
    harness: options.harness ?? HANDOFF_TOOL_SPECS.opencode.alias,
    modelId: options.modelId ?? AGENTIC_DEFAULTS.unknownValue,
    results,
    ...(options.threshold === undefined ? {} : { threshold: options.threshold }),
    ...(options.dateIso === undefined ? {} : { dateIso: options.dateIso }),
  });

  return { results, summary };
};
