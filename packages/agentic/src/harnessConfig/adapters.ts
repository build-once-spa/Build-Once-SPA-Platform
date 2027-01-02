import path from 'node:path';
import { HANDOFF_TOOL_SPECS } from '../handoff/toolSpecs.ts';
import { isProtectedHarnessSettingsPath } from './protectedBoundary.ts';
import type {
  HarnessConfigAdapter,
  HarnessConfigRegistry,
  HarnessDescriptor,
} from './types.ts';

/** Built-in descriptors for all supported coding harnesses. */
export const BUILTIN_HARNESS_DESCRIPTORS: readonly HarnessDescriptor[] = [
  {
    id: 'agy',
    displayName: 'Antigravity',
    configPath: '.gemini/antigravity-cli/settings.json',
    protectedPaths: ['.gemini/antigravity-cli/settings.json'],
    skillsDir: '.gemini/config/skills',
    projectSkillsDir: '.gemini/skills',
    verbosityKey: 'verbosity',
    userHint:
      'Use /effort or Antigravity settings UI to set verbosity to high, or run build-once-agentic config set --harness agy --key verbosity --value high --user-interactive.',
  },
  {
    id: 'gemini-cli',
    displayName: 'Gemini CLI',
    configPath: '.gemini/config/config.json',
    protectedPaths: ['.gemini/config/config.json'],
    skillsDir: '.gemini/config/skills',
    projectSkillsDir: '.gemini/skills',
    verbosityKey: 'ui.verbosity',
    userHint:
      'Use /effort or edit ~/.gemini/config/config.json to set ui.verbosity to high, or run build-once-agentic config set --harness gemini-cli --key verbosity --value high --user-interactive.',
  },
  {
    id: HANDOFF_TOOL_SPECS.opencode.alias,
    displayName: 'OpenCode',
    configPath: '.config/opencode/opencode.json',
    protectedPaths: [],
    skillsDir: '.config/opencode/skills',
    projectSkillsDir: '.opencode/skills',
    verbosityKey: 'verbosity',
    userHint: 'Run build-once-agentic config set --harness opencode --key verbosity --value high',
  },
  {
    id: 'agents',
    displayName: 'Universal Agents',
    configPath: '.agents/config.json',
    protectedPaths: [],
    skillsDir: '.agents/skills',
    projectSkillsDir: '.agents/skills',
    verbosityKey: 'verbosity',
    userHint: 'Universal agentskills.io directory (~/.agents/skills and .agents/skills).',
  },
  {
    id: 'claude-code',
    displayName: 'Claude Code',
    configPath: '.claude/settings.json',
    protectedPaths: [],
    skillsDir: '.claude/skills',
    verbosityKey: 'verbosity',
    userHint: 'Run build-once-agentic config set --harness claude-code --key verbosity --value high',
  },
  {
    id: 'codex',
    displayName: 'Codex CLI',
    configPath: '.codex/config.json',
    protectedPaths: [],
    skillsDir: '.codex/skills',
    verbosityKey: 'verbosity',
    userHint: 'Run build-once-agentic config set --harness codex --key verbosity --value high',
  },
  {
    id: 'cursor',
    displayName: 'Cursor',
    configPath: '.cursor/settings.json',
    protectedPaths: [],
    skillsDir: '.cursor/skills',
    verbosityKey: 'verbosity',
    userHint: 'Run build-once-agentic config set --harness cursor --key verbosity --value high',
  },
  {
    id: 'copilot',
    displayName: 'GitHub Copilot',
    configPath: '.copilot/config.json',
    protectedPaths: [],
    skillsDir: '.copilot/skills',
    verbosityKey: 'verbosity',
    userHint: 'Run build-once-agentic config set --harness copilot --key verbosity --value high',
  },
];

const isAdapterInstance = (value: HarnessConfigAdapter | HarnessDescriptor): value is HarnessConfigAdapter => {
  return 'descriptor' in value && typeof value.resolveConfigPath === 'function';
};

/** Wraps a `HarnessDescriptor` into a polymorphic `HarnessConfigAdapter`. */
export const createHarnessConfigAdapter = (descriptor: HarnessDescriptor): HarnessConfigAdapter => {
  return {
    descriptor,
    resolveConfigPath: (homeDir: string, configPathOverride?: string) =>
      configPathOverride ? path.resolve(configPathOverride) : path.resolve(homeDir, descriptor.configPath),
    resolveSkillsDir: (homeDir: string) => path.resolve(homeDir, descriptor.skillsDir),
    resolveProjectSkillsDir: (projectDir: string) =>
      path.resolve(projectDir, descriptor.projectSkillsDir ?? descriptor.skillsDir),
    isProtectedPath: (targetPath: string) => isProtectedHarnessSettingsPath(targetPath, descriptor.protectedPaths),
  };
};

/** Creates an extensible registry of harness config adapters (defaults to built-in harnesses). */
export const createHarnessConfigRegistry = (
  initial: readonly (HarnessConfigAdapter | HarnessDescriptor)[] = BUILTIN_HARNESS_DESCRIPTORS,
  options: { readonly immutable?: boolean } = {},
): HarnessConfigRegistry => {
  const entries = new Map<string, HarnessConfigAdapter>();
  for (const item of initial) {
    const adapter = isAdapterInstance(item) ? item : createHarnessConfigAdapter(item);
    entries.set(adapter.descriptor.id, adapter);
  }

  const registry: HarnessConfigRegistry = {
    list: () => [...entries.values()],
    get: (id: string) => entries.get(id),
    has: (id: string) => entries.has(id),
    register: (adapterOrDescriptor: HarnessConfigAdapter | HarnessDescriptor) => {
      const adapter = isAdapterInstance(adapterOrDescriptor)
        ? adapterOrDescriptor
        : createHarnessConfigAdapter(adapterOrDescriptor);

      if (options.immutable) {
        return createHarnessConfigRegistry([...entries.values(), adapter]);
      }
      entries.set(adapter.descriptor.id, adapter);
      return registry;
    },
  };

  return registry;
};

/** Immutable default registry pre-populated with all 7 built-in coding harnesses. */
export const DEFAULT_HARNESS_CONFIG_REGISTRY: HarnessConfigRegistry = createHarnessConfigRegistry(
  BUILTIN_HARNESS_DESCRIPTORS,
  { immutable: true },
);
