import type {
  AiContextWorkspaceConfig,
  NormalizedWorkspaceConfig,
  WorkspaceValidationFinding,
} from './types.ts';
import {
  checkRelativeWorkspaceTarget,
  isNonEmptyString,
  scanWorkspaceFieldSafety,
  validateWorkspaceRepoList,
} from './workspaceSchemaChecks.ts';

/** Default UTF-8 byte ceiling for generated workspace L0 `core.md` (`8,192 B`). */
export const DEFAULT_WORKSPACE_L0_MAX_BYTES = 8_192;

/** Default UTF-8 byte ceiling for each generated workspace module (`12,288 B`). */
export const DEFAULT_WORKSPACE_MODULE_MAX_BYTES = 12_288;

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Normalizes an `AiContextWorkspaceConfig` into concrete budgets and ordered defaults. */
export const normalizeWorkspaceConfig = (input: AiContextWorkspaceConfig): NormalizedWorkspaceConfig => ({
  name: input.name.trim(),
  description: (input.description ?? 'Declarative multi-repository workspace topology and verification baseline.').trim(),
  maxL0Bytes: input.maxL0Bytes ?? DEFAULT_WORKSPACE_L0_MAX_BYTES,
  maxModuleBytes: input.maxModuleBytes ?? DEFAULT_WORKSPACE_MODULE_MAX_BYTES,
  repos: input.repos,
  rules: input.rules ?? [],
  toolchain: {
    nodeVersion: input.toolchain?.nodeVersion ?? '>=22.18',
    packageManager: input.toolchain?.packageManager ?? 'npm',
    verifyAllCommand: input.toolchain?.verifyAllCommand ?? 'npm run typecheck && npm run lint && npm run build && npm test',
    extraCommands: input.toolchain?.extraCommands ?? [],
    gates: input.toolchain?.gates ?? [],
  },
  extraCoreBullets: input.extraCoreBullets ?? [],
  relativeLinks: input.relativeLinks ?? [],
});

const validateStructure = (input: unknown, out: WorkspaceValidationFinding[]): input is AiContextWorkspaceConfig => {
  if (!isRecord(input) || !isNonEmptyString(input['name']) || !Array.isArray(input['repos']) || input['repos'].length === 0) {
    out.push({
      code: 'invalid-schema',
      severity: 'error',
      file: 'workspace',
      message: 'aiContext.workspace requires non-empty "name" and at least one entry in "repos".',
    });
    return false;
  }

  const l0 = input['maxL0Bytes'];
  const mod = input['maxModuleBytes'];
  if ((l0 !== undefined && (typeof l0 !== 'number' || !Number.isFinite(l0) || l0 <= 0)) ||
    (mod !== undefined && (typeof mod !== 'number' || !Number.isFinite(mod) || mod <= 0))) {
    out.push({
      code: 'invalid-schema',
      severity: 'error',
      file: 'workspace',
      message: 'maxL0Bytes and maxModuleBytes must be positive finite numbers.',
    });
    return false;
  }

  return true;
};

/** Validates a declarative `aiContext.workspace` config for schema, dependencies, relative links, and safety. */
export const validateWorkspaceConfig = (
  input: unknown,
): { readonly ok: boolean; readonly config: NormalizedWorkspaceConfig | null; readonly findings: readonly WorkspaceValidationFinding[] } => {
  const findings: WorkspaceValidationFinding[] = [];
  if (!validateStructure(input, findings)) return { ok: false, config: null, findings };

  const config = normalizeWorkspaceConfig(input);
  validateWorkspaceRepoList(config.repos, findings);
  for (const link of config.relativeLinks) checkRelativeWorkspaceTarget(`relativeLink:${link.label}`, link.target, findings);

  scanWorkspaceFieldSafety('workspace.config', JSON.stringify(config), findings);
  return { ok: findings.every((f) => f.severity !== 'error'), config, findings };
};
