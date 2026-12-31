import path from 'node:path';
import { classifyAstViolation, parseViolationLocation } from '#rfc/rfcRuleMatcher.ts';
import type { WaiverTelemetry } from './types.ts';
import { isWaiverMatchingTarget } from './waiverMatcher.ts';
import { loadWaiverRegistry } from './waiverRegistry.ts';

/** Applies `.build-once/waivers.json` suppression and fail-closed errors to `runRfcLint` violations. */
export const applyWaiversToLintViolations = (params: {
  readonly rootDir: string;
  readonly violations: readonly string[];
  readonly waiversPath?: string;
  readonly now?: Date;
  readonly skipWaivers?: boolean;
}): { readonly violations: readonly string[]; readonly waiverTelemetry?: WaiverTelemetry } => {
  if (params.skipWaivers) return { violations: params.violations };

  const registry = loadWaiverRegistry({
    rootDir: params.rootDir,
    ...(params.waiversPath === undefined ? {} : { waiversPath: params.waiversPath }),
    ...(params.now === undefined ? {} : { now: params.now }),
  });

  if (!registry.exists) return { violations: params.violations };

  let suppressedCount = 0;
  const kept: string[] = [];

  for (const violation of params.violations) {
    const loc = parseViolationLocation(violation);
    const astKey = classifyAstViolation(violation);
    const candidateIds = astKey ? [astKey] : [];
    const waived = candidateIds.length > 0 && registry.activeWaivers.some((w) => isWaiverMatchingTarget(w, candidateIds, loc.file));
    if (waived) suppressedCount += 1;
    else kept.push(violation);
  }

  const relWaivers = path.relative(params.rootDir, registry.waiversPath).replace(/\\/g, '/') || '.build-once/waivers.json';
  const errorViolations = registry.errors.map((err) => `${relWaivers}:1: [${err.code}] ${err.message}`);

  return {
    violations: [...kept, ...errorViolations],
    waiverTelemetry: { ...registry.telemetry, suppressedCount },
  };
};
