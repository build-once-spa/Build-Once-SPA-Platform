import fs from 'node:fs';
import path from 'node:path';
import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import { AGENTIC_CLI_FLAGS } from '#agentic/cli/constants/cliFlags';
import type { AgenticCliFlags } from '#agentic/cli/types';
import type {
  DeterministicEvidencePacket,
  EvidenceModuleMetricInput,
  EvidenceSelectionOptions,
  SemanticReviewPassResult,
  SemanticRubricDefinition,
} from './types.ts';

interface ParsedSemanticReviewFlags {
  readonly listRubrics: boolean;
  readonly selectOnly: boolean;
  readonly inputPath?: string;
  readonly targetRef: string;
  readonly rubricId?: string;
  readonly rubricVersion?: string;
  readonly outPath?: string;
  readonly dryRun: boolean;
  readonly json: boolean;
  readonly compact: boolean;
  readonly selection: EvidenceSelectionOptions;
}

const parseOptionalNonNegInt = (raw: string | boolean | undefined, name: string): number | undefined => {
  if (raw === undefined || raw === false) return undefined;
  if (raw === true) throw new Error(`Missing integer value for --${name}.`);
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 0) throw new Error(`Invalid non-negative integer for --${name}: ${raw}`);
  return parsed;
};

const parseOptionalNumber = (raw: string | boolean | undefined, name: string): number | undefined => {
  if (raw === undefined || raw === false) return undefined;
  if (raw === true) throw new Error(`Missing numeric value for --${name}.`);
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) throw new Error(`Invalid number for --${name}: ${raw}`);
  return parsed;
};

/** Parses and validates CLI flags for `semantic-review`. */
export const parseSemanticReviewFlags = (flags: AgenticCliFlags): ParsedSemanticReviewFlags => {
  const maxModules = parseOptionalNonNegInt(flags['max-modules'], 'max-modules');
  const maxDiffChars = parseOptionalNonNegInt(flags['max-diff-chars'], 'max-diff-chars');
  const minGravityScore = parseOptionalNumber(flags['min-gravity'], 'min-gravity');

  const inputFlag = flags['input'];
  const targetFlag = flags['target'];
  const rubricFlag = flags['rubric'];
  const rubricVerFlag = flags['rubric-version'];
  const outFlag = flags['out'];

  return {
    listRubrics: flags['list-rubrics'] === true,
    selectOnly: flags['select-only'] === true,
    ...(typeof inputFlag === 'string' ? { inputPath: inputFlag } : {}),
    targetRef: typeof targetFlag === 'string' && targetFlag.trim().length > 0 ? targetFlag : 'HEAD',
    ...(typeof rubricFlag === 'string' ? { rubricId: rubricFlag } : {}),
    ...(typeof rubricVerFlag === 'string' ? { rubricVersion: rubricVerFlag } : {}),
    ...(typeof outFlag === 'string' ? { outPath: outFlag } : {}),
    dryRun: flags[AGENTIC_CLI_FLAGS.DRY_RUN] === true,
    json: flags[AGENTIC_CLI_FLAGS.JSON] === true,
    compact: flags[AGENTIC_CLI_FLAGS.COMPACT] === true,
    selection: {
      ...(maxModules === undefined ? {} : { maxModules }),
      ...(maxDiffChars === undefined ? {} : { maxDiffChars }),
      ...(minGravityScore === undefined ? {} : { minGravityScore }),
    },
  };
};

const parseModuleEntry = (item: unknown, idx: number): EvidenceModuleMetricInput => {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) {
    throw new Error(`Module entry at index ${idx} must be an object.`);
  }
  const fields = new Map<string, unknown>(Object.entries(item));

  const pathVal = fields.get('path');
  const locVal = fields.get('loc');
  const churnVal = fields.get('churn');
  const exportedVal = fields.get('exportedSymbols');

  const rawSignals = fields.get('riskSignals');
  const riskSignals = Array.isArray(rawSignals)
    ? rawSignals.filter((s): s is string => typeof s === 'string')
    : undefined;
  const rawDiff = fields.get('diffSnippet');

  return {
    path: typeof pathVal === 'string' ? pathVal : '',
    loc: typeof locVal === 'number' ? locVal : Number.NaN,
    churn: typeof churnVal === 'number' ? churnVal : Number.NaN,
    exportedSymbols: typeof exportedVal === 'number' ? exportedVal : Number.NaN,
    ...(riskSignals === undefined ? {} : { riskSignals }),
    ...(typeof rawDiff === 'string' ? { diffSnippet: rawDiff } : {}),
  };
};

/** Loads module metric inputs from a JSON file (`{ modules: [...] }` or `[...]`). */
export const loadModulesInputFile = (
  cwd: string,
  inputPath: string,
): { readonly targetRef?: string; readonly modules: readonly EvidenceModuleMetricInput[] } => {
  const resolved = path.resolve(cwd, inputPath);
  if (!fs.existsSync(resolved)) throw new Error(`Input file not found: ${resolved}`);
  const raw = JSON.parse(fs.readFileSync(resolved, 'utf8')) as unknown;

  if (Array.isArray(raw)) return { modules: raw.map(parseModuleEntry) };
  if (typeof raw === 'object' && raw !== null && 'modules' in raw && Array.isArray(raw.modules)) {
    const targetRef = 'targetRef' in raw && typeof raw.targetRef === 'string' ? raw.targetRef : undefined;
    return { ...(targetRef === undefined ? {} : { targetRef }), modules: raw.modules.map(parseModuleEntry) };
  }
  throw new Error('Input JSON must be an array of module metrics or an object with a "modules" array.');
};

/** Formats rubric list output as concise text. */
export const formatRubricListText = (rubrics: readonly SemanticRubricDefinition[], compact: boolean): string =>
  rubrics
    .map((r) => (compact ? `${r.id}@${r.version}` : `${r.id}@${r.version} — ${r.title} (${r.criteria.length} criteria)`))
    .join('\n');

/** Formats evidence packet or full review result as concise text. */
export const formatSemanticReviewText = (
  payload: DeterministicEvidencePacket | SemanticReviewPassResult,
  compact: boolean,
): string => {
  if ('auditLog' in payload) {
    const header = `[${payload.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL}] rubric=${payload.rubricId}@${payload.rubricVersion} packet=${payload.evidencePacket.packetId} findings=${payload.findings.length}`;
    if (compact || payload.findings.length === 0) return header;
    const lines = payload.findings.map((f) => `- [${f.severity}] ${f.evidenceId} (${f.criterionId}): ${f.summary}`);
    return [header, ...lines].join('\n');
  }
  const header = `[EVIDENCE] packet=${payload.packetId} scanned=${payload.metrics.totalModulesScanned} selected=${payload.metrics.selectedCount} maxGravity=${payload.metrics.maxGravityScore}`;
  if (compact || payload.selectedEvidence.length === 0) return header;
  const lines = payload.selectedEvidence.map((e) => `- ${e.evidenceId} gravity=${e.gravityScore} path=${e.path}`);
  return [header, ...lines].join('\n');
};
