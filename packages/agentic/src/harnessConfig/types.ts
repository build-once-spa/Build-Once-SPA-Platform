/** Built-in coding harness identifiers supported by polymorphic config/skills adapters. */
export type HarnessId =
  | 'agy'
  | 'gemini-cli'
  | 'opencode'
  | 'agents'
  | 'claude-code'
  | 'codex'
  | 'cursor'
  | 'copilot';

/** Supported verbosity levels normalized across coding harnesses. */
export type VerbosityLevel = 'low' | 'medium' | 'high';

/** Execution actor controlling protected settings file read/write access. */
export type HarnessConfigActor = 'agent' | 'user';

/** Dot-separated JSON path for a harness configuration setting (e.g. `ui.verbosity`). */
export type HarnessSettingPath = string;

/** Mutable plain JSON configuration object keyed by setting property names. */
export interface JsonConfigObject {
  [key: string]: unknown;
}

/** Readonly plain JSON configuration object keyed by setting property names. */
export interface ReadonlyJsonConfigObject {
  readonly [key: string]: unknown;
}

/** Declarative descriptor defining a harness config file, protected paths, skills dir, and verbosity key. */
export interface HarnessDescriptor {
  readonly id: HarnessId | (string & {});
  readonly displayName: string;
  readonly configPath: string;
  readonly protectedPaths: readonly string[];
  readonly skillsDir: string;
  readonly projectSkillsDir?: string;
  readonly verbosityKey: HarnessSettingPath;
  readonly userHint: string;
}

/** Polymorphic adapter resolving config paths, skills directories, and protection checks for one harness. */
export interface HarnessConfigAdapter {
  readonly descriptor: HarnessDescriptor;
  readonly resolveConfigPath: (homeDir: string, configPathOverride?: string) => string;
  readonly resolveSkillsDir: (homeDir: string) => string;
  readonly resolveProjectSkillsDir: (projectDir: string) => string;
  readonly isProtectedPath: (targetPath: string) => boolean;
}

/** Mutable/queryable registry of polymorphic harness adapters. */
export interface HarnessConfigRegistry {
  readonly list: () => readonly HarnessConfigAdapter[];
  readonly get: (id: string) => HarnessConfigAdapter | undefined;
  readonly has: (id: string) => boolean;
  readonly register: (adapter: HarnessConfigAdapter | HarnessDescriptor) => HarnessConfigRegistry;
}

/** Summary emitted by `mineHarnessSettings` for one harness. */
export interface MinedHarnessSetting {
  readonly harness: string;
  readonly displayName: string;
  readonly configPath: string;
  readonly skillsDir: string;
  readonly skillsPresent: boolean;
  readonly protected: boolean;
  readonly status: 'ok' | 'missing' | 'invalid-json' | 'protected-skipped';
  readonly verbosity: VerbosityLevel | null;
  readonly keys: readonly string[];
  readonly userHint?: string;
  readonly error?: string;
}

/** Result emitted by `loadHarnessSetting` when reading a specific key. */
export interface HarnessConfigReadResult {
  readonly ok: boolean;
  readonly harness: string;
  readonly key: string;
  readonly resolvedKey: string;
  readonly configPath: string;
  readonly protected: boolean;
  readonly status: 'ok' | 'missing' | 'invalid-json' | 'protected-user-action-required';
  readonly value: unknown;
  readonly found: boolean;
  readonly userHint?: string;
  readonly error?: string;
}

/** Result emitted by `setHarnessSetting` when writing or previewing a setting change. */
export interface HarnessConfigWriteResult {
  readonly ok: boolean;
  readonly harness: string;
  readonly key: string;
  readonly resolvedKey: string;
  readonly configPath: string;
  readonly protected: boolean;
  readonly status: 'updated' | 'dry-run' | 'invalid-json' | 'protected-user-action-required';
  readonly dryRun: boolean;
  readonly previousValue: unknown;
  readonly newValue: unknown;
  readonly userHint?: string;
  readonly error?: string;
}

/** Result emitted per harness by `ensureHighVerbosity`. */
export interface EnsureVerbosityResult {
  readonly harness: string;
  readonly displayName: string;
  readonly configPath: string;
  readonly verbosityKey: string;
  readonly targetVerbosity: VerbosityLevel;
  readonly previousVerbosity: VerbosityLevel | null;
  readonly status: 'suggest-user' | 'already-high' | 'already-target' | 'updated' | 'invalid-json';
  readonly protected: boolean;
  readonly dryRun: boolean;
  readonly userHint?: string;
  readonly actionCommand?: string;
  readonly error?: string;
}

/** Shared options controlling actor boundary, home/config overrides, registry, and dry-run behavior. */
export interface HarnessConfigOptions {
  readonly actor?: HarnessConfigActor;
  readonly homeDir?: string;
  readonly configPath?: string;
  readonly harnesses?: readonly string[];
  readonly harnessId?: string;
  readonly targetVerbosity?: VerbosityLevel;
  readonly registry?: HarnessConfigRegistry;
  readonly dryRun?: boolean;
}
