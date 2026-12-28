import path from 'node:path';
import { scanAbsolutePaths, scanHandTypedPins, scanSecrets } from '@build-once-spa/governance/context';
import type {
  AiContextWorkspaceConfig,
  NormalizedWorkspaceConfig,
  WorkspaceRepoEntry,
  WorkspaceValidationFinding,
} from './types.ts';

/** Default UTF-8 byte ceiling for generated workspace L0 `core.md` (`8,192 B`). */
export const DEFAULT_WORKSPACE_L0_MAX_BYTES = 8_192;

/** Default UTF-8 byte ceiling for each generated workspace module (`12,288 B`). */
export const DEFAULT_WORKSPACE_MODULE_MAX_BYTES = 12_288;

const WORKSTATION_RE = /(?:\/Users\/[A-Za-z0-9._-]+|\/home\/[A-Za-z0-9._-]+|[A-Za-z]:\\Users\\|file:\/\/\/Users\/|sidecar:\/\/)/;
const EXTRA_SECRET_RE = /(?:AIza[0-9A-Za-z_-]{20,}|Bearer\s+[A-Za-z0-9._-]{10,}|xox[bp]-[A-Za-z0-9-]{10,}|npm_[A-Za-z0-9]{20,})/;

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const scanFieldSafety = (label: string, text: string, out: WorkspaceValidationFinding[]): void => {
  for (const f of scanAbsolutePaths(label, text)) {
    out.push({ code: 'workstation-path', severity: 'error', file: label, message: f.message });
  }
  if (WORKSTATION_RE.test(text)) {
    out.push({ code: 'workstation-path', severity: 'error', file: label, message: `Forbidden workstation or scheme path in "${label}".` });
  }

  for (const f of scanSecrets(label, text)) {
    out.push({ code: 'unsafe-secret', severity: 'error', file: label, message: f.message });
  }
  if (EXTRA_SECRET_RE.test(text)) {
    out.push({ code: 'unsafe-secret', severity: 'error', file: label, message: `Secret-like token pattern detected in "${label}".` });
  }

  for (const f of scanHandTypedPins(label, text)) {
    out.push({ code: 'hand-typed-pin', severity: 'error', file: label, message: f.message });
  }
};

const checkRelativeTarget = (label: string, target: string, out: WorkspaceValidationFinding[]): void => {
  const trimmed = target.trim();
  if (trimmed.length === 0 || /\s/.test(trimmed) || path.isAbsolute(trimmed) || /^[A-Za-z]:\\/.test(trimmed)) {
    out.push({ code: 'broken-relative-link', severity: 'error', file: label, message: `Target "${target}" must be a relative workspace path without spaces.` });
  }
};

const validateRepoList = (repos: readonly WorkspaceRepoEntry[], out: WorkspaceValidationFinding[]): void => {
  const ids = new Set<string>();
  for (const repo of repos) {
    if (!isNonEmptyString(repo.id) || !isNonEmptyString(repo.name) || !isNonEmptyString(repo.path) || !isNonEmptyString(repo.role)) {
      out.push({ code: 'invalid-schema', severity: 'error', file: 'workspace.repos', message: 'Every repo entry requires non-empty id, name, path, and role.' });
      continue;
    }

    if (ids.has(repo.id)) {
      out.push({ code: 'duplicate-repo-id', severity: 'error', file: 'workspace.repos', message: `Duplicate repository id "${repo.id}".` });
    }
    ids.add(repo.id);
    checkRelativeTarget(`repo:${repo.id}.path`, repo.path, out);
    if (repo.docsPath !== undefined) checkRelativeTarget(`repo:${repo.id}.docsPath`, repo.docsPath, out);
  }

  for (const repo of repos) {
    for (const dep of repo.dependsOn ?? []) {
      if (!ids.has(dep)) {
        out.push({ code: 'unknown-dependency', severity: 'error', file: 'workspace.repos', message: `Repo "${repo.id}" dependsOn unknown id "${dep}".` });
      }
    }
  }
};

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
    out.push({ code: 'invalid-schema', severity: 'error', file: 'workspace', message: 'aiContext.workspace requires non-empty "name" and at least one entry in "repos".' });
    return false;
  }

  const l0 = input['maxL0Bytes'];
  const mod = input['maxModuleBytes'];
  if ((l0 !== undefined && (typeof l0 !== 'number' || !Number.isFinite(l0) || l0 <= 0)) ||
      (mod !== undefined && (typeof mod !== 'number' || !Number.isFinite(mod) || mod <= 0))) {
    out.push({ code: 'invalid-schema', severity: 'error', file: 'workspace', message: 'maxL0Bytes and maxModuleBytes must be positive finite numbers.' });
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
  validateRepoList(config.repos, findings);
  for (const link of config.relativeLinks) checkRelativeTarget(`relativeLink:${link.label}`, link.target, findings);

  scanFieldSafety('workspace.config', JSON.stringify(config), findings);
  return { ok: findings.every((f) => f.severity !== 'error'), config, findings };
};
