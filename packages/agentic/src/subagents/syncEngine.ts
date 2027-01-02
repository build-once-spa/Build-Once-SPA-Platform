import fs from 'node:fs';
import path from 'node:path';
import { generateAllSubagentAdapters } from './generators.ts';
import { validateSubagentsConfig } from './subagentConfig.ts';
import type {
  DelegationPolicyConfig,
  SubagentConfigEntry,
  SubagentSyncReport,
  SubagentSyncTargetResult,
} from './types/config.ts';

/** Options controlling `syncSubagents` and `checkSubagents` execution. */
export interface SubagentSyncOptions {
  readonly rootDir: string;
  readonly subagents: Readonly<Record<string, SubagentConfigEntry>> | undefined;
  readonly delegation?: DelegationPolicyConfig;
  readonly knownSkills?: ReadonlySet<string>;
  readonly dryRun?: boolean;
  readonly check?: boolean;
}

/** Synchronizes or drift-checks 5-harness subagent adapter files under `rootDir`. */
export const syncSubagents = (options: SubagentSyncOptions): SubagentSyncReport => {
  const dryRun = Boolean(options.dryRun);
  const check = Boolean(options.check);
  const validation = validateSubagentsConfig(options.subagents, options.delegation, {
    rootDir: options.rootDir,
    ...(options.knownSkills ? { knownSkills: options.knownSkills } : {}),
  });

  if (!validation.ok) {
    return {
      ok: false,
      dryRun,
      check,
      targets: [],
      issues: validation.issues,
    };
  }

  const artifacts = generateAllSubagentAdapters(validation.subagents, validation.delegation);
  const targets: SubagentSyncTargetResult[] = [];

  for (const artifact of artifacts) {
    const absPath = path.resolve(options.rootDir, artifact.relativePath);
    const exists = fs.existsSync(absPath);
    const current = exists ? fs.readFileSync(absPath, 'utf8') : null;

    if (current === artifact.content) {
      targets.push({
        harness: artifact.harness,
        id: artifact.id,
        relativePath: artifact.relativePath,
        status: 'up-to-date',
      });
      continue;
    }

    if (check) {
      targets.push({
        harness: artifact.harness,
        id: artifact.id,
        relativePath: artifact.relativePath,
        status: exists ? 'drifted' : 'missing',
      });
      continue;
    }

    if (!dryRun) {
      fs.mkdirSync(path.dirname(absPath), { recursive: true });
      fs.writeFileSync(absPath, artifact.content, 'utf8');
    }
    targets.push({
      harness: artifact.harness,
      id: artifact.id,
      relativePath: artifact.relativePath,
      status: 'written',
    });
  }

  const hasDrift = targets.some((t) => t.status === 'drifted' || t.status === 'missing');
  return {
    ok: !hasDrift,
    dryRun,
    check,
    targets,
    issues: [],
  };
};

/** Drift-checks all configured subagent adapter files without modifying disk. */
export const checkSubagents = (options: Omit<SubagentSyncOptions, 'check' | 'dryRun'>): SubagentSyncReport => {
  return syncSubagents({ ...options, check: true, dryRun: true });
};
