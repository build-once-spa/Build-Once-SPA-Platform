import path from 'node:path';
import { mineSignalsFromJsonl } from '#agentic/provenance/signalMiner';
import { createErr, createOk, getOptionalFlag } from '../contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';

const parseSignalsCsv = (raw?: string): readonly string[] | undefined => {
  if (raw === undefined) return undefined;
  const list = raw.split(',').map((item) => item.trim()).filter(Boolean);
  return list.length > 0 ? list : undefined;
};

/** Handles `build-once-agentic context mine-signals` with injectable signals and zero hardcoded personal paths. */
export const handleContextMineSignals = (event: AgenticCliEvent): AgenticCliResponse => {
  const inputArg = getOptionalFlag(event.flags, 'input');
  if (!inputArg) {
    return createErr(
      'Usage: build-once-agentic context mine-signals --input <file> [--signals <a,b>] [--out <file>] [--compact] [--json]',
      400,
      2,
    );
  }

  const outArg = getOptionalFlag(event.flags, 'out');
  const signals = parseSignalsCsv(getOptionalFlag(event.flags, 'signals'));
  const json = Boolean(event.flags['json']);
  const compact = Boolean(event.flags['compact']);

  try {
    const report = mineSignalsFromJsonl({
      inputPath: path.resolve(event.cwd, inputArg),
      ...(outArg === undefined ? {} : { outputPath: path.resolve(event.cwd, outArg) }),
      ...(signals === undefined ? {} : { signals }),
    });

    const summary = `mine-signals: scanned=${report.scannedRows} skipped=${report.skippedInvalidRows} candidates=${report.candidateCount}`;
    const details = report.candidates.slice(0, 10).map((c) => `- ${c.date}: ${c.text} [${c.matchedSignals.join(', ')}]`);
    const rawText = json ? undefined : (compact || details.length === 0 ? summary : [summary, ...details].join('\n'));

    return createOk('Mined rule signals from JSONL history', report, rawText);
  } catch (err: unknown) {
    return createErr(err instanceof Error ? err.message : String(err), 400, 2);
  }
};
