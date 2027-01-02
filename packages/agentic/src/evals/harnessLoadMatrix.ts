import fs from 'node:fs';
import path from 'node:path';
import { HANDOFF_TOOL_SPECS } from '../handoff/toolSpecs.ts';
import { DEFAULT_HARNESS_LOAD_MATRIX } from './harnessLoadCatalog.ts';
import type {
  EvalHarnessId,
  HarnessLoadCheckResult,
  HarnessLoadContract,
  HarnessLoadMatrixReport,
} from './types.ts';

const DEFAULT_GLOBAL_BUDGET_BYTES = 16_384;
const DEFAULT_WORKSPACE_BUDGET_BYTES = 8_192;
const CUE_INDEX_RE = /\bcue-index\b/;
const DEDUPE_CORE_PIN_RE = /<!--\s*extends:[^\n]*\(core deduped\)\s*-->/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Verifies workspace `opencode.json` does not re-load duplicate `AGENTS.md` / `.ai/` instruction bridges alongside global install. */
export const checkOpenCodeSingleLoad = (
  workspaceDir: string,
  globalAgentsPath: string,
): { readonly ok: boolean; readonly issues: readonly string[] } => {
  const workspaceConfig = path.join(workspaceDir, 'opencode.json');
  if (!fs.existsSync(workspaceConfig) || !fs.existsSync(globalAgentsPath)) return { ok: true, issues: [] };

  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(workspaceConfig, 'utf8'));
  } catch {
    return { ok: false, issues: ['Workspace opencode.json is not valid JSON during single-load verification.'] };
  }

  if (!isRecord(parsed) || !Array.isArray(parsed['instructions']) || parsed['instructions'].length === 0) {
    return { ok: true, issues: [] };
  }

  const duplicates = parsed['instructions']
    .filter((entry): entry is string => typeof entry === 'string')
    .filter((entry) => /(?:AGENTS\.md|\.ai\/|opencode\/AGENTS\.md)/i.test(entry));

  if (duplicates.length === 0) return { ok: true, issues: [] };
  return {
    ok: false,
    issues: [`Workspace opencode.json retains duplicate instructions bridge (${duplicates.join(', ')}) alongside global ${globalAgentsPath}.`],
  };
};

const evaluateAdapterFile = (
  filePath: string,
  label: string,
  budgetBytes: number,
  expectedBytes: string | undefined,
  required: boolean,
  checkedPaths: string[],
  issues: string[],
  contents: string[],
): number => {
  checkedPaths.push(filePath);
  if (!fs.existsSync(filePath)) {
    if (required) issues.push(`Missing adapter: ${label}`);
    return 0;
  }

  const raw = fs.readFileSync(filePath, 'utf8');
  contents.push(raw);
  const bytes = Buffer.byteLength(raw, 'utf8');
  if (bytes > budgetBytes) issues.push(`Adapter ${label} is ${bytes} B, exceeding ${budgetBytes} B budget.`);
  if (expectedBytes !== undefined && raw !== expectedBytes) issues.push(`Adapter ${label} differs from canonical generated output.`);
  return bytes;
};

/** Evaluates installed global/workspace adapters against budgets, canonical bytes, cue-index/dedupe flags, and OpenCode single-load hygiene. */
export const evaluateHarnessLoadMatrix = (options: {
  readonly homeDir: string;
  readonly workspaceDir: string;
  readonly canonicalGlobalBytes?: string;
  readonly canonicalWorkspaceBytesByHarness?: Partial<Record<EvalHarnessId, string>>;
  readonly globalBudgetBytes?: number;
  readonly workspaceBudgetBytes?: number;
  readonly requireCueIndex?: boolean;
  readonly requireDedupeInheritedCore?: boolean;
  readonly contracts?: readonly HarnessLoadContract[];
}): HarnessLoadMatrixReport => {
  const globalBudget = options.globalBudgetBytes ?? DEFAULT_GLOBAL_BUDGET_BYTES;
  const workspaceBudget = options.workspaceBudgetBytes ?? DEFAULT_WORKSPACE_BUDGET_BYTES;
  const contracts = options.contracts ?? DEFAULT_HARNESS_LOAD_MATRIX;

  const results: HarnessLoadCheckResult[] = contracts.map((contract) => {
    const checkedPaths: string[] = [];
    const issues: string[] = [];
    const contents: string[] = [];
    let bytesLoaded = 0;

    const skipOptional = contract.optionalDir !== undefined && !fs.existsSync(path.join(options.homeDir, contract.optionalDir));
    if (contract.globalPath !== undefined && !skipOptional) {
      bytesLoaded += evaluateAdapterFile(path.join(options.homeDir, contract.globalPath), contract.globalPath, globalBudget, options.canonicalGlobalBytes, true, checkedPaths, issues, contents);
    }

    const wsRel = contract.workspacePaths[0];
    const expectedWs = options.canonicalWorkspaceBytesByHarness?.[contract.harness];
    if (wsRel !== undefined && (contract.disposition === 'workspace-only' || expectedWs !== undefined)) {
      bytesLoaded += evaluateAdapterFile(path.join(options.workspaceDir, wsRel), wsRel, workspaceBudget, expectedWs, true, checkedPaths, issues, contents);
    }

    const singleLoad = contract.harness === HANDOFF_TOOL_SPECS.opencode.alias && contract.globalPath !== undefined
      ? checkOpenCodeSingleLoad(options.workspaceDir, path.join(options.homeDir, contract.globalPath))
      : { ok: true, issues: [] };
    issues.push(...singleLoad.issues);

    const cueIndexVerified = contents.length === 0 ? undefined : contents.some((raw) => CUE_INDEX_RE.test(raw));
    const dedupeInheritedCoreVerified = contents.length === 0 ? undefined : contents.some((raw) => DEDUPE_CORE_PIN_RE.test(raw));
    if (options.requireCueIndex && cueIndexVerified === false) issues.push(`Adapter ${contract.harness} is missing cue-index digest format.`);
    if (options.requireDedupeInheritedCore && dedupeInheritedCoreVerified === false) {
      issues.push(`Adapter ${contract.harness} is missing dedupeInheritedCore pin (<!-- extends: ... (core deduped) -->).`);
    }

    return {
      harness: contract.harness, disposition: contract.disposition, ok: issues.length === 0, checkedPaths, bytesLoaded,
      budgetBytes: contract.disposition === 'workspace-only' ? workspaceBudget : globalBudget, singleLoadVerified: singleLoad.ok,
      ...(options.requireCueIndex === undefined || cueIndexVerified === undefined ? {} : { cueIndexVerified }),
      ...(options.requireDedupeInheritedCore === undefined || dedupeInheritedCoreVerified === undefined ? {} : { dedupeInheritedCoreVerified }),
      issues,
    };
  });

  return { schemaVersion: '1.0', ok: results.every((r) => r.ok), results };
};
