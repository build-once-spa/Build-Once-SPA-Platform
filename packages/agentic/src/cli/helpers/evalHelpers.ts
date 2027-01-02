import fs from 'node:fs';
import path from 'node:path';
import { CHECK_STATUS } from '@build-once-spa/contracts/governance';
import { AGENTIC_DEFAULTS } from '#agentic/config/defaults';
import { HANDOFF_TOOL_SPECS } from '#agentic/handoff/toolSpecs';
import type {
  ComplianceEvalResult,
  ComplianceEvalSummary,
  EvalHarnessId,
  HarnessLoadMatrixReport,
} from '#agentic/evals/types';
import { AGENTIC_CLI_FLAGS } from '../constants/cliFlags.ts';
import type { AgenticCliFlags } from '../types.ts';

const VALID_HARNESSES = new Map<string, EvalHarnessId>([
  [HANDOFF_TOOL_SPECS.opencode.alias, HANDOFF_TOOL_SPECS.opencode.alias],
  ['codex', 'codex'],
  ['gemini', 'gemini'],
  ['claude', 'claude'],
  ['cursor', 'cursor'],
  ['copilot', 'copilot'],
]);

const getFlag = (flags: AgenticCliFlags, key: string): string | undefined => {
  const value = flags[key];
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
};

const parsePositiveInt = (flags: AgenticCliFlags, key: string): number | undefined => {
  const raw = getFlag(flags, key);
  if (raw === undefined) return undefined;
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) throw new Error(`Invalid --${key} "${raw}" (expected positive integer).`);
  return num;
};

const parseThreshold = (flags: AgenticCliFlags): number | undefined => {
  const raw = getFlag(flags, 'threshold');
  if (raw === undefined) return undefined;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0 || num > 1) throw new Error(`Invalid --threshold "${raw}" (expected number in [0, 1]).`);
  return num;
};

/** Parses and validates `build-once-agentic eval` CLI flags without unsafe casts. */
export const parseEvalCliFlags = (flags: AgenticCliFlags) => {
  const rawHarness = getFlag(flags, AGENTIC_CLI_FLAGS.HARNESS);
  const harness = rawHarness === undefined ? HANDOFF_TOOL_SPECS.opencode.alias : VALID_HARNESSES.get(rawHarness);
  if (!harness) {
    throw new Error(`Invalid --harness "${rawHarness}". Expected: ${[...VALID_HARNESSES.keys()].join(', ')}.`);
  }

  return {
    homeFlag: getFlag(flags, AGENTIC_CLI_FLAGS.HOME),
    workspaceFlag: getFlag(flags, 'workspace') ?? getFlag(flags, AGENTIC_CLI_FLAGS.ROOT),
    transcriptFlag: getFlag(flags, 'transcript'),
    modelId: getFlag(flags, 'model') ?? AGENTIC_DEFAULTS.unknownValue,
    harness,
    globalBudgetBytes: parsePositiveInt(flags, 'global-budget'),
    workspaceBudgetBytes: parsePositiveInt(flags, 'workspace-budget'),
    threshold: parseThreshold(flags),
    requireCueIndex: Boolean(flags['require-cue-index']),
    requireDedupeInheritedCore: Boolean(flags['require-dedupe-core']),
    json: Boolean(flags[AGENTIC_CLI_FLAGS.JSON]),
    compact: Boolean(flags[AGENTIC_CLI_FLAGS.COMPACT]),
  };
};

/** Loads arbitrary registered rule IDs from `--registered-rules` and/or `--registry <file>`. */
export const loadRegisteredRuleIds = (cwd: string, flags: AgenticCliFlags): readonly string[] => {
  const ids = new Set<string>();
  const csv = getFlag(flags, 'registered-rules');
  if (csv) {
    for (const part of csv.split(',')) {
      const trimmed = part.trim();
      if (trimmed.length > 0) ids.add(trimmed);
    }
  }

  const registryFlag = getFlag(flags, 'registry');
  if (!registryFlag) return [...ids];

  const registryPath = path.resolve(cwd, registryFlag);
  if (!fs.existsSync(registryPath)) throw new Error(`Rule registry file not found: ${registryPath}`);

  const parsed: unknown = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return [...ids];

  const rules = new Map<string, unknown>(Object.entries(parsed)).get('rules');
  if (!Array.isArray(rules)) return [...ids];

  for (const entry of rules) {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) continue;
    const map = new Map<string, unknown>(Object.entries(entry));
    const idVal = map.get('id');
    const anchorVal = map.get('anchor');
    if (typeof idVal === 'string' && idVal.trim().length > 0) ids.add(idVal.trim());
    if (typeof anchorVal === 'string' && anchorVal.trim().length > 0) ids.add(anchorVal.trim());
  }

  return [...ids];
};

/** Formats load-matrix and compliance eval output for human or `--compact` consumption. */
export const formatEvalText = (
  loadMatrix: HarnessLoadMatrixReport | undefined,
  compliance: { readonly results: readonly ComplianceEvalResult[]; readonly summary: ComplianceEvalSummary } | undefined,
  compact: boolean,
): string => {
  const lines: string[] = [];

  if (loadMatrix) {
    const passed = loadMatrix.results.filter((r) => r.ok).length;
    const summaryLine = `EVAL load-matrix ${loadMatrix.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} harnesses=${passed}/${loadMatrix.results.length}`;
    if (compact) {
      const failed = loadMatrix.results.filter((r) => !r.ok).map((r) => `${r.harness}:${r.issues.join(';')}`);
      lines.push(failed.length > 0 ? `${summaryLine} | ${failed.join(' ; ')}` : summaryLine);
    } else {
      lines.push(summaryLine);
      for (const r of loadMatrix.results) {
        lines.push(`- ${r.harness} (${r.disposition}): ${r.ok ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} ${r.bytesLoaded}/${r.budgetBytes} B${r.issues.length > 0 ? ` — ${r.issues.join('; ')}` : ''}`);
      }
    }
  }

  if (compliance) {
    const s = compliance.summary;
    const summaryLine = `EVAL compliance ${s.meetsThreshold ? CHECK_STATUS.PASS : CHECK_STATUS.FAIL} harness=${s.harness} passRate=${s.passedPrompts}/${s.totalPrompts} (${(s.passRate * 100).toFixed(1)}%) threshold=${(s.threshold * 100).toFixed(1)}%`;
    lines.push(summaryLine);
    if (!compact) {
      for (const res of compliance.results) {
        if (!res.ok) lines.push(`- ${res.promptId} [${res.cue}]: ${res.findings.map((f) => `${f.code}: ${f.message}`).join('; ')}`);
      }
    }
  }

  return lines.join('\n');
};
