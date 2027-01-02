import path from 'node:path';
import { scanAbsolutePaths, scanHandTypedPins, scanSecrets } from '@build-once-spa/governance/context';
import type { WorkspaceRepoEntry, WorkspaceValidationFinding } from './types.ts';

const WORKSTATION_RE = /(?:\/Users\/[A-Za-z0-9._-]+|\/home\/[A-Za-z0-9._-]+|[A-Za-z]:\\Users\\|file:\/\/\/Users\/|sidecar:\/\/)/;
const EXTRA_SECRET_RE = /(?:AIza[0-9A-Za-z_-]{20,}|Bearer\s+[A-Za-z0-9._-]{10,}|xox[bp]-[A-Za-z0-9-]{10,}|npm_[A-Za-z0-9]{20,})/;

/** Type guard verifying a non-empty trimmed string. */
export const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

/** Scans serialized workspace config text for workstation paths, secrets, and hand-typed pins. */
export const scanWorkspaceFieldSafety = (label: string, text: string, out: WorkspaceValidationFinding[]): void => {
  for (const f of scanAbsolutePaths(label, text)) {
    out.push({
      code: 'workstation-path',
      severity: 'error',
      file: label,
      message: f.message,
    });
  }
  if (WORKSTATION_RE.test(text)) {
    out.push({
      code: 'workstation-path',
      severity: 'error',
      file: label,
      message: `Forbidden workstation or scheme path in "${label}".`,
    });
  }

  for (const f of scanSecrets(label, text)) {
    out.push({
      code: 'unsafe-secret',
      severity: 'error',
      file: label,
      message: f.message,
    });
  }
  if (EXTRA_SECRET_RE.test(text)) {
    out.push({
      code: 'unsafe-secret',
      severity: 'error',
      file: label,
      message: `Secret-like token pattern detected in "${label}".`,
    });
  }

  for (const f of scanHandTypedPins(label, text)) {
    out.push({
      code: 'hand-typed-pin',
      severity: 'error',
      file: label,
      message: f.message,
    });
  }
};

/** Validates that `target` is a relative workspace path without spaces. */
export const checkRelativeWorkspaceTarget = (label: string, target: string, out: WorkspaceValidationFinding[]): void => {
  const trimmed = target.trim();
  if (trimmed.length === 0 || /\s/.test(trimmed) || path.isAbsolute(trimmed) || /^[A-Za-z]:\\/.test(trimmed)) {
    out.push({
      code: 'broken-relative-link',
      severity: 'error',
      file: label,
      message: `Target "${target}" must be a relative workspace path without spaces.`,
    });
  }
};

/** Validates repo entries for required fields, unique IDs, relative paths, and valid dependencies. */
export const validateWorkspaceRepoList = (repos: readonly WorkspaceRepoEntry[], out: WorkspaceValidationFinding[]): void => {
  const ids = new Set<string>();
  for (const repo of repos) {
    if (!isNonEmptyString(repo.id) || !isNonEmptyString(repo.name) || !isNonEmptyString(repo.path) || !isNonEmptyString(repo.role)) {
      out.push({
        code: 'invalid-schema',
        severity: 'error',
        file: 'workspace.repos',
        message: 'Every repo entry requires non-empty id, name, path, and role.',
      });
      continue;
    }

    if (ids.has(repo.id)) {
      out.push({
        code: 'duplicate-repo-id',
        severity: 'error',
        file: 'workspace.repos',
        message: `Duplicate repository id "${repo.id}".`,
      });
    }
    ids.add(repo.id);
    checkRelativeWorkspaceTarget(`repo:${repo.id}.path`, repo.path, out);
    if (repo.docsPath !== undefined) checkRelativeWorkspaceTarget(`repo:${repo.id}.docsPath`, repo.docsPath, out);
  }

  for (const repo of repos) {
    for (const dep of repo.dependsOn ?? []) {
      if (!ids.has(dep)) {
        out.push({
          code: 'unknown-dependency',
          severity: 'error',
          file: 'workspace.repos',
          message: `Repo "${repo.id}" dependsOn unknown id "${dep}".`,
        });
      }
    }
  }
};
