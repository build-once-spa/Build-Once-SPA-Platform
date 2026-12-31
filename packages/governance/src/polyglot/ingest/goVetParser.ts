import { POLYGLOT_DIAGNOSTIC_SEVERITY } from './diagnosticsBridge.ts';
import { POLYGLOT_LINTER_KIND } from './ingestRegistries.ts';
import { normalizeIngestPath } from './ingestSpecs.ts';
import type { NormalizedDiagnostic } from './types.ts';

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const parseGoPosn = (
  posn: string,
  rootDir?: string,
): { readonly file: string; readonly line: number; readonly column?: number } => {
  const match = posn.match(/^(.+?):(\d+)(?::(\d+))?$/);
  if (!match?.[1] || !match[2]) return { file: normalizeIngestPath(posn, rootDir), line: 1 };

  const line = Number.parseInt(match[2], 10);
  const col = match[3] ? Number.parseInt(match[3], 10) : undefined;
  return {
    file: normalizeIngestPath(match[1], rootDir),
    line: Number.isFinite(line) && line > 0 ? line : 1,
    ...(col !== undefined && Number.isFinite(col) ? { column: col } : {}),
  };
};

const parseGoVetJsonEntries = (
  payload: unknown,
  rootDir: string | undefined,
  out: NormalizedDiagnostic[],
): void => {
  if (!isRecord(payload)) {
    throw new Error('Invalid go vet JSON output: expected an object keyed by package.');
  }

  for (const analyzers of Object.values(payload)) {
    if (!isRecord(analyzers)) continue;
    for (const [analyzerName, items] of Object.entries(analyzers)) {
      if (!Array.isArray(items)) continue;
      for (const item of items) {
        if (!isRecord(item) || typeof item['posn'] !== 'string' || typeof item['message'] !== 'string') {
          throw new Error('Invalid go vet JSON diagnostic entry: missing posn or message.');
        }
        const loc = parseGoPosn(item['posn'], rootDir);
        out.push({
          tool: POLYGLOT_LINTER_KIND.GO_VET,
          ruleId: analyzerName || 'vet',
          severity: POLYGLOT_DIAGNOSTIC_SEVERITY.ERROR,
          file: loc.file,
          line: loc.line,
          ...(loc.column === undefined ? {} : { column: loc.column }),
          message: item['message'].trim(),
        });
      }
    }
  }
};

/** Parses `go vet` JSON (`go vet -json`) or text diagnostics, failing closed on malformed input. */
export const parseGoVetOutput = (raw: string, rootDir?: string): readonly NormalizedDiagnostic[] => {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error('Invalid go vet output: input is empty.');

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const out: NormalizedDiagnostic[] = [];
    try {
      if (trimmed.startsWith('{') && trimmed.includes('\n{')) {
        for (const chunk of trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0)) {
          parseGoVetJsonEntries(JSON.parse(chunk), rootDir, out);
        }
      } else {
        parseGoVetJsonEntries(JSON.parse(trimmed), rootDir, out);
      }
      return out;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Malformed go vet JSON output: ${msg}`);
    }
  }

  const diagnostics: NormalizedDiagnostic[] = [];
  for (const rawLine of trimmed.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('# ')) continue;

    const match = line.match(/^(.+?):(\d+)(?::(\d+))?:\s+(.+)$/);
    if (!match?.[1] || !match[2] || !match[4]) {
      throw new Error(`Malformed go vet text line: "${line}".`);
    }

    const lineNum = Number.parseInt(match[2], 10);
    const colNum = match[3] ? Number.parseInt(match[3], 10) : undefined;
    diagnostics.push({
      tool: POLYGLOT_LINTER_KIND.GO_VET,
      ruleId: 'vet',
      severity: POLYGLOT_DIAGNOSTIC_SEVERITY.ERROR,
      file: normalizeIngestPath(match[1], rootDir),
      line: lineNum,
      ...(colNum !== undefined ? { column: colNum } : {}),
      message: match[4].trim(),
    });
  }

  return diagnostics;
};
