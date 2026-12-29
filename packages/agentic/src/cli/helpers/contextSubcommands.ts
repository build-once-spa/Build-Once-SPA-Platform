import {
  ContextBundleError,
  analyzeContextDuplicates,
  formatContextDuplicateReport,
  writeContextBundle,
} from '@build-once-spa/governance/context';
import { createErr, createOk } from '../contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';

type LoadedAiContext = Awaited<ReturnType<AgenticCliEvent['services']['loadGovernanceConfig']>>['config']['aiContext'];

export const handleBundleSubcommand = (
  rootDir: string,
  settings: LoadedAiContext,
  dryRun: boolean,
  text: (v: string) => string | undefined,
): AgenticCliResponse => {
  if (settings.bundle === null) {
    return createErr('aiContext.bundle not configured; add { sections: [...] } to build a portable bundle.', 400, 2);
  }
  if (settings.bundle.sections.length === 0) {
    return createErr('aiContext.bundle.sections must contain at least one section.', 400, 2);
  }
  try {
    const result = writeContextBundle(rootDir, settings.bundle, { dryRun });
    const prefix = dryRun ? '[dry-run] ' : '';
    const summary = `${prefix}bundle: ${result.outputPath} (${result.bytes} bytes, ${result.entries.length} entries, ${result.sections} sections)`;

    return createOk(
      'Context bundle built',
      {
        outputPath: result.outputPath,
        written: result.written,
        dryRun,
        bytes: result.bytes,
        sections: result.sections,
        entries: result.entries,
      },
      text(summary),
    );
  } catch (err: unknown) {
    if (err instanceof ContextBundleError) {
      return createErr(err.message, 422, 1, { code: err.code, path: err.path });
    }
    throw err;
  }
};

export const handleCheckDuplicatesSubcommand = (
  event: AgenticCliEvent,
  rootDir: string,
  settings: LoadedAiContext,
  text: (v: string) => string | undefined,
): AgenticCliResponse => {
  if (settings.duplicates === null) {
    return createErr('aiContext.duplicates not configured; add { roots: [...] } to run the duplicate gate.', 400, 2);
  }
  if (settings.duplicates.roots.length === 0) {
    return createErr('aiContext.duplicates.roots must contain at least one root.', 400, 2);
  }
  try {
    const report = analyzeContextDuplicates(rootDir, settings.duplicates);
    const verbose = Boolean(event.flags['verbose']) || Boolean(event.flags['v']);
    const raw = text(formatContextDuplicateReport(report, { verbose }));
    if (!report.ok) {
      const failure = createErr('Duplicate content found', 422, 1, report);
      return raw === undefined ? failure : { ...failure, rawText: raw };
    }
    return createOk('No duplicate content found', report, raw);
  } catch (err: unknown) {
    if (err instanceof RangeError) return createErr(err.message, 400, 2);
    throw err;
  }
};
