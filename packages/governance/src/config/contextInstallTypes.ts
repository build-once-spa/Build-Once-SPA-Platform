import type { ContextHarnessInstallTarget } from '../context/contextInstall.ts';

/** Declarative copy mapping from canonical repo output to an installed harness or custom path. */
export interface AiContextInstallFileInput {
  readonly from: string;
  readonly to?: string;
  readonly harness?: ContextHarnessInstallTarget['harness'];
  readonly registryTarget?: boolean;
  readonly optionalDir?: string;
}

/** Declarative recursive directory sync mapping. */
export interface AiContextInstallDirectoryInput {
  readonly from: string;
  readonly to: string;
}

/** Declarative workspace pointer file verified or written during installation. */
export interface AiContextInstallPointerInput {
  readonly path: string;
  readonly content: string;
}

/** Declarative local workstation/workspace context installation settings (`#298`). */
export interface AiContextInstallConfig {
  readonly homeDir?: string;
  readonly workspaceDir?: string;
  readonly requiredSources?: readonly string[];
  readonly files?: readonly AiContextInstallFileInput[];
  readonly directories?: readonly AiContextInstallDirectoryInput[];
  readonly pointers?: readonly AiContextInstallPointerInput[];
  readonly cleanupPaths?: readonly string[];
}

/** Normalized `aiContext.install` settings consumed by `build-once-agentic context install`. */
export interface ResolvedAiContextInstallConfig {
  readonly homeDir?: string;
  readonly workspaceDir?: string;
  readonly requiredSources: readonly string[];
  readonly files: readonly AiContextInstallFileInput[];
  readonly directories: readonly AiContextInstallDirectoryInput[];
  readonly pointers: readonly AiContextInstallPointerInput[];
  readonly cleanupPaths: readonly string[];
}

/** Merges optional `aiContext.install` configuration overrides onto resolved defaults. */
export function mergeContextInstallConfig(
  base: ResolvedAiContextInstallConfig | null,
  override?: AiContextInstallConfig,
): ResolvedAiContextInstallConfig | null {
  if (!override) return base;
  const homeDir = override.homeDir ?? base?.homeDir;
  const workspaceDir = override.workspaceDir ?? base?.workspaceDir;

  return {
    ...(homeDir === undefined ? {} : { homeDir }),
    ...(workspaceDir === undefined ? {} : { workspaceDir }),
    requiredSources: [...(override.requiredSources ?? base?.requiredSources ?? [])],
    files: (override.files ?? base?.files ?? []).map((entry) => ({ ...entry })),
    directories: (override.directories ?? base?.directories ?? []).map((entry) => ({ ...entry })),
    pointers: (override.pointers ?? base?.pointers ?? []).map((entry) => ({ ...entry })),
    cleanupPaths: [...(override.cleanupPaths ?? base?.cleanupPaths ?? [])],
  };
}
