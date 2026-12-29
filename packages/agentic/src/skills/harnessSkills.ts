import os from 'node:os';
import { DEFAULT_HARNESS_CONFIG_REGISTRY } from '#agentic/harnessConfig/adapters';
import type { HarnessConfigAdapter, HarnessConfigRegistry } from '#agentic/harnessConfig/types';
import { resolveBundledSkillsDir } from './bundleSkills.ts';
import { installBundledSkills } from './installSkills.ts';
import type { InstallBundledSkillsReport } from './types.ts';

/** Options for installing or drift-checking bundled skills across registered harnesses. */
export interface InstallSkillsForHarnessesOptions {
  readonly harnesses?: readonly string[] | 'all';
  readonly homeDir?: string;
  readonly skills?: readonly string[];
  readonly dryRun?: boolean;
  readonly check?: boolean;
  readonly includeSharedAgentsDir?: boolean;
  readonly registry?: HarnessConfigRegistry;
  readonly bundledSkillsDir?: string;
}

/** Per-harness result entry returned by `installBundledSkillsForHarnesses`. */
export interface HarnessSkillsTargetReport {
  readonly harness: string;
  readonly displayName: string;
  readonly report: InstallBundledSkillsReport;
}

/** Aggregate report returned by `installBundledSkillsForHarnesses`. */
export interface HarnessSkillsInstallReport {
  readonly ok: boolean;
  readonly targets: readonly HarnessSkillsTargetReport[];
}

const HARNESS_ALIASES: Readonly<Record<string, string>> = {
  antigravity: 'agy',
  claude: 'claude-code',
  'github-copilot': 'copilot',
};

/** Normalizes harness IDs (e.g. `claude` -> `claude-code`, `antigravity` -> `agy`). */
export const normalizeSkillsHarnessId = (id: string): string => {
  const trimmed = id.trim().toLowerCase();
  return HARNESS_ALIASES[trimmed] ?? trimmed;
};

const resolveTargetAdapters = (
  registry: HarnessConfigRegistry,
  harnesses?: readonly string[] | 'all',
  includeSharedAgentsDir = true,
): readonly HarnessConfigAdapter[] => {
  if (!harnesses || harnesses === 'all' || harnesses.length === 0 || (harnesses.length === 1 && harnesses[0] === 'all')) {
    return registry.list();
  }

  const seen = new Set<string>();
  const resolved: HarnessConfigAdapter[] = [];

  for (const rawId of harnesses) {
    const id = normalizeSkillsHarnessId(rawId);
    const adapter = registry.get(id);
    if (!adapter) {
      const known = registry.list().map((item) => item.descriptor.id).join(', ');
      throw new Error(`Unknown harness "${rawId}". Supported harnesses: ${known}.`);
    }
    if (!seen.has(adapter.descriptor.id)) {
      seen.add(adapter.descriptor.id);
      resolved.push(adapter);
    }
  }

  // Ensure shared `.agents/skills` parity alongside per-harness discovery paths.
  if (includeSharedAgentsDir && !seen.has('agents')) {
    const agentsAdapter = registry.get('agents');
    if (agentsAdapter) {
      resolved.push(agentsAdapter);
    }
  }

  return resolved;
};

/** Resolves the skills installation directory for a harness via `HarnessConfigRegistry`. */
export const resolveHarnessSkillsDir = (
  harnessId: string,
  homeDir = os.homedir(),
  registry: HarnessConfigRegistry = DEFAULT_HARNESS_CONFIG_REGISTRY,
): string => {
  const normalized = normalizeSkillsHarnessId(harnessId);
  const adapter = registry.get(normalized);
  if (!adapter) {
    const known = registry.list().map((item) => item.descriptor.id).join(', ');
    throw new Error(`Unknown harness "${harnessId}". Supported harnesses: ${known}.`);
  }
  return adapter.resolveSkillsDir(homeDir);
};

/** Installs or drift-checks bundled universal skills across one or all harness skills directories. */
export const installBundledSkillsForHarnesses = (
  options: InstallSkillsForHarnessesOptions = {},
): HarnessSkillsInstallReport => {
  const registry = options.registry ?? DEFAULT_HARNESS_CONFIG_REGISTRY;
  const homeDir = options.homeDir ?? os.homedir();
  const bundledSkillsDir = options.bundledSkillsDir ?? resolveBundledSkillsDir();
  const adapters = resolveTargetAdapters(
    registry,
    options.harnesses,
    options.includeSharedAgentsDir ?? true,
  );

  const targets: HarnessSkillsTargetReport[] = adapters.map((adapter) => ({
    harness: adapter.descriptor.id,
    displayName: adapter.descriptor.displayName,
    report: installBundledSkills(
      {
        targetDir: adapter.resolveSkillsDir(homeDir),
        ...(options.skills === undefined ? {} : { skills: options.skills }),
        ...(options.dryRun === undefined ? {} : { dryRun: options.dryRun }),
        ...(options.check === undefined ? {} : { check: options.check }),
      },
      bundledSkillsDir,
    ),
  }));

  return {
    ok: targets.every((item) => item.report.ok),
    targets,
  };
};
