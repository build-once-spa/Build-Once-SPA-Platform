import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import { isProtectedHarnessSettingsPath } from '#agentic/harnessConfig/protectedBoundary';
import { readSessionTelemetryLedger } from '#agentic/observability/telemetryLedger';
import type {
  AgentToolingFinding,
  AgentToolingRecord,
  AgentToolingUsageSummary,
  InstallTargetMapping,
} from './types.ts';

const EXTRA_PROTECTED_SUFFIXES: readonly string[] = [
  '/.gemini/settings.json',
  '/.gemini/antigravity/settings.json',
  '/.config/opencode/opencode.json',
];

const sha256File = (filePath: string): string => createHash('sha256').update(readFileSync(filePath)).digest('hex');

const listRelativeFiles = (baseDir: string, currentDir = baseDir, out: string[] = []): string[] => {
  if (!existsSync(currentDir) || !statSync(currentDir).isDirectory()) return out;
  for (const entry of readdirSync(currentDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const abs = join(currentDir, entry.name);
    if (entry.isDirectory()) listRelativeFiles(baseDir, abs, out);
    else if (entry.isFile()) out.push(relative(baseDir, abs).replace(/\\/g, '/'));
  }
  return out;
};

/** Performs read-only SHA-256 checksum comparison between source and installed harness skill dirs. */
export const checkInstallTargetDrift = (
  rootDir: string,
  installTargets: readonly InstallTargetMapping[],
  severity: 'error' | 'warn',
): readonly AgentToolingFinding[] => {
  const findings: AgentToolingFinding[] = [];
  for (const mapping of installTargets) {
    const srcAbs = resolve(rootDir, mapping.sourceDir);
    const dstAbs = resolve(rootDir, mapping.targetDir);
    if (
      isProtectedHarnessSettingsPath(srcAbs, EXTRA_PROTECTED_SUFFIXES) ||
      isProtectedHarnessSettingsPath(dstAbs, EXTRA_PROTECTED_SUFFIXES) ||
      !existsSync(srcAbs) || !statSync(srcAbs).isDirectory()
    ) continue;

    if (!existsSync(dstAbs) || !statSync(dstAbs).isDirectory()) {
      findings.push({
        code: 'INSTALL_CHECKSUM_DRIFT', severity, targetId: `install:${mapping.harness}`, sourcePath: mapping.sourceDir,
        message: `Installed target directory missing for harness "${mapping.harness}" at ${mapping.targetDir}.`,
      });
      continue;
    }

    for (const rel of listRelativeFiles(srcAbs)) {
      const dstFile = join(dstAbs, rel);
      if (!existsSync(dstFile) || sha256File(join(srcAbs, rel)) !== sha256File(dstFile)) {
        findings.push({
          code: 'INSTALL_CHECKSUM_DRIFT', severity, targetId: `install:${mapping.harness}:${rel}`,
          sourcePath: join(mapping.sourceDir, rel),
          message: `Checksum drift between ${join(mapping.sourceDir, rel)} and ${join(mapping.targetDir, rel)}.`,
        });
      }
    }
  }
  return findings;
};

/** Consumes an optional observe telemetry ledger; returns `status: 'unknown'` when absent. */
export const consumeObserveLedgerUsage = (
  rootDir: string,
  records: readonly AgentToolingRecord[],
  observeLedgerPath: string | undefined,
  repeatedToolThreshold = 3,
): { readonly usage: AgentToolingUsageSummary; readonly findings: readonly AgentToolingFinding[] } => {
  const emptyUsage = (ledgerPath?: string): AgentToolingUsageSummary => ({
    status: 'unknown', ...(ledgerPath ? { ledgerPath } : {}), sessionCount: 0,
    toolUsageCounts: {}, repeatedTools: [], unusedSkills: [],
  });
  if (!observeLedgerPath) return { usage: emptyUsage(), findings: [] };
  const resolvedLedger = resolve(rootDir, observeLedgerPath);
  if (!existsSync(resolvedLedger) || !statSync(resolvedLedger).isFile()) {
    return { usage: emptyUsage(resolvedLedger), findings: [] };
  }

  const sessions = readSessionTelemetryLedger(resolvedLedger);
  const counts: Record<string, number> = {};
  for (const session of sessions) for (const tool of session.toolsUsed) counts[tool] = (counts[tool] ?? 0) + 1;

  const knownMappedIds = new Set(records.map((r) => r.id));
  const repeatedTools = Object.entries(counts)
    .filter(([tool, count]) => count >= repeatedToolThreshold && !knownMappedIds.has(tool))
    .map(([tool]) => tool).sort();
  const unusedSkills = sessions.length >= 3
    ? records.filter((r) => r.kind === 'skill' && r.status === 'active' && (counts[r.id] ?? 0) === 0).map((r) => r.id).sort()
    : [];

  const findings: AgentToolingFinding[] = [
    ...repeatedTools.map((tool): AgentToolingFinding => ({
      code: 'OBSERVED_REPEATED_OPERATION', severity: INVARIANT_RATCHET_MODE.WARN, targetId: tool,
      message: `Observed tool "${tool}" used ${counts[tool]} times across sessions without a dedicated skill/workflow entry.`,
    })),
    ...unusedSkills.map((skillId): AgentToolingFinding => ({
      code: 'OBSERVED_UNUSED_SKILL', severity: INVARIANT_RATCHET_MODE.WARN, targetId: skillId,
      message: `Active skill "${skillId}" had 0 observed usages across ${sessions.length} recorded sessions.`,
    })),
  ];

  return {
    usage: {
      status: 'available',
      ledgerPath: resolvedLedger,
      sessionCount: sessions.length,
      toolUsageCounts: counts,
      repeatedTools,
      unusedSkills,
    },
    findings,
  };
};
