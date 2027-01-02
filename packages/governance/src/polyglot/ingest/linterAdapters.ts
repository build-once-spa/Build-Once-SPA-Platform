import fs from 'node:fs';
import path from 'node:path';
import type { RfcScoreFinding } from '#rfc/types/score.ts';
import { diagnosticsToRfcScoreFindings, POLYGLOT_DIAGNOSTIC_SEVERITY } from './diagnosticsBridge.ts';
import { parseGoVetOutput } from './goVetParser.ts';
import { POLYGLOT_LINTER_KIND } from './ingestRegistries.ts';
import { normalizeIngestPath } from './ingestSpecs.ts';
import { parseSarifToNormalizedDiagnostics } from '../sarifIngest.ts';
import type {
  LinterAdapterInput,
  NormalizedDiagnostic,
  PolyglotDiagnosticSeverity,
  PolyglotLinterKind,
} from './types.ts';
import type { SarifIngestOptions } from '../types.ts';

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/** Parses `ruff` JSON (`--output-format json`) or SARIF 2.1.0 diagnostics. */
export const parseRuffOutput = (raw: string, rootDir?: string): readonly NormalizedDiagnostic[] => {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error('Invalid ruff output: input is empty.');

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Malformed ruff JSON/SARIF output: ${msg}`);
  }

  if (isRecord(parsed) && Array.isArray(parsed['runs'])) {
    return parseSarifToNormalizedDiagnostics(parsed, rootDir);
  }

  if (!Array.isArray(parsed)) {
    throw new Error('Invalid ruff output: expected a JSON array or SARIF 2.1.0 object.');
  }

  return parsed.map((entry) => {
    if (!isRecord(entry) || typeof entry['message'] !== 'string' || typeof entry['filename'] !== 'string') {
      throw new Error('Invalid ruff diagnostic entry: missing filename or message.');
    }

    const loc = isRecord(entry['location']) ? entry['location'] : undefined;
    const row = loc && typeof loc['row'] === 'number' ? loc['row'] : 1;
    const col = loc && typeof loc['column'] === 'number' ? loc['column'] : undefined;
    const code = typeof entry['code'] === 'string' && entry['code'].trim() ? entry['code'].trim() : 'RUFF';
    const url = typeof entry['url'] === 'string' ? entry['url'] : undefined;

    return {
      tool: POLYGLOT_LINTER_KIND.RUFF,
      ruleId: code,
      severity: POLYGLOT_DIAGNOSTIC_SEVERITY.ERROR,
      file: normalizeIngestPath(entry['filename'], rootDir),
      line: Math.max(1, row),
      ...(col === undefined ? {} : { column: col }),
      message: entry['message'].trim(),
      ...(url === undefined ? {} : { helpUri: url }),
    };
  });
};

const mapSpotBugsPriority = (priority: string | undefined): PolyglotDiagnosticSeverity => {
  if (priority === '1') return POLYGLOT_DIAGNOSTIC_SEVERITY.ERROR;
  if (priority === '3') return POLYGLOT_DIAGNOSTIC_SEVERITY.NOTE;
  return POLYGLOT_DIAGNOSTIC_SEVERITY.WARNING;
};

/** Parses `spotbugs` XML (`<BugCollection>`) or SARIF 2.1.0 diagnostics. */
export const parseSpotBugsOutput = (raw: string, rootDir?: string): readonly NormalizedDiagnostic[] => {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error('Invalid SpotBugs output: input is empty.');

  if (trimmed.startsWith('{')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Malformed SpotBugs SARIF JSON: ${msg}`);
    }

    return parseSarifToNormalizedDiagnostics(parsed, rootDir);
  }

  if (!/<BugCollection\b/.test(trimmed)) {
    throw new Error('Invalid SpotBugs XML: missing <BugCollection> root element.');
  }

  const diagnostics: NormalizedDiagnostic[] = [];
  for (const bugMatch of trimmed.matchAll(/<BugInstance\s+([^>]+)>([\s\S]*?)<\/BugInstance>/g)) {
    const attrs = bugMatch[1] ?? '';
    const body = bugMatch[2] ?? '';
    const type = attrs.match(/\btype\s*=\s*"([^"]+)"/)?.[1] ?? 'SPOTBUGS';
    const priority = attrs.match(/\bpriority\s*=\s*"([^"]+)"/)?.[1];

    const sourceMatch = body.match(/<SourceLine\s+([^>]+?)\/?>/);
    const srcAttrs = sourceMatch?.[1] ?? '';
    const sourcepath = srcAttrs.match(/\bsourcepath\s*=\s*"([^"]+)"/)?.[1];
    const startRaw = srcAttrs.match(/\bstart\s*=\s*"(\d+)"/)?.[1];

    const longMsg = body.match(/<LongMessage>([\s\S]*?)<\/LongMessage>/)?.[1]?.trim();
    const shortMsg = body.match(/<ShortMessage>([\s\S]*?)<\/ShortMessage>/)?.[1]?.trim();

    diagnostics.push({
      tool: POLYGLOT_LINTER_KIND.SPOTBUGS,
      ruleId: type,
      severity: mapSpotBugsPriority(priority),
      file: normalizeIngestPath(sourcepath, rootDir),
      line: startRaw ? Math.max(1, Number.parseInt(startRaw, 10)) : 1,
      message: longMsg ?? shortMsg ?? `SpotBugs reported ${type}.`,
    });
  }

  return diagnostics;
};

/** Parses raw output from a supported native linter (`go-vet`, `ruff`, `spotbugs`). */
export const parseNativeLinterOutput = (
  linter: PolyglotLinterKind,
  raw: string,
  rootDir?: string,
): readonly NormalizedDiagnostic[] => {
  if (linter === POLYGLOT_LINTER_KIND.GO_VET) return parseGoVetOutput(raw, rootDir);
  if (linter === POLYGLOT_LINTER_KIND.RUFF) return parseRuffOutput(raw, rootDir);
  return parseSpotBugsOutput(raw, rootDir);
};

/** Loads and normalizes one or more native linter reports into `RfcScoreFinding` entries. */
export const loadNativeLinterFindings = (
  rootDir: string,
  inputs: readonly LinterAdapterInput[],
  options: Omit<SarifIngestOptions, 'rootDir'> = {},
): readonly RfcScoreFinding[] => {
  const diagnostics: NormalizedDiagnostic[] = [];

  for (const input of inputs) {
    const resolved = path.resolve(rootDir, input.filePath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Native linter report file not found: ${resolved}`);
    }

    const content = fs.readFileSync(resolved, 'utf8');
    diagnostics.push(...parseNativeLinterOutput(input.linter, content, rootDir));
  }

  return diagnosticsToRfcScoreFindings(diagnostics, { ...options, rootDir });
};
