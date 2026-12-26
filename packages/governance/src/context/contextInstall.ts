import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

/** Supported context harness installation paths (one verified mapping). */
export interface ContextHarnessInstallTarget {
  readonly harness: 'opencode' | 'codex' | 'gemini' | 'claude' | 'cursor' | 'copilot';
  readonly scope: 'global' | 'workspace';
  readonly path: string;
  readonly optionalDir?: string;
}

/** Verified harness install matrix: global rule files + explicit workspace-only clients. */
export const CONTEXT_HARNESS_INSTALL_TARGETS: readonly ContextHarnessInstallTarget[] = [
  { harness: 'opencode', scope: 'global', path: '.config/opencode/AGENTS.md' },
  { harness: 'codex', scope: 'global', path: '.codex/AGENTS.md' },
  { harness: 'gemini', scope: 'global', path: '.gemini/GEMINI.md' },
  { harness: 'claude', scope: 'global', path: '.claude/CLAUDE.md', optionalDir: '.claude' },
  { harness: 'cursor', scope: 'workspace', path: '.cursor/rules/core.mdc' },
  { harness: 'copilot', scope: 'workspace', path: '.github/copilot-instructions.md' },
];

/** Portable installed registry target shared by resolver/CLI tooling. */
export const CONTEXT_REGISTRY_INSTALL_TARGET = {
  scope: 'global',
  path: '.config/ai-context/rules/registry.json',
} as const;

/** Injectable root directories for deterministic install layouts/drift tests. */
export interface ContextInstallRoots {
  readonly homeDir: string;
  readonly workspaceDir: string;
}

/** Resolves one harness target to an absolute path + optional-dir policy for the given roots. */
export function resolveHarnessInstallTarget(
  harness: ContextHarnessInstallTarget['harness'],
  roots: ContextInstallRoots,
): { readonly path: string; readonly optionalDir?: string; readonly scope: 'global' | 'workspace' } {
  const target = CONTEXT_HARNESS_INSTALL_TARGETS.find((item) => item.harness === harness);
  if (target === undefined) throw new Error(`Unknown context harness "${harness}".`);

  const base = target.scope === 'global' ? roots.homeDir : roots.workspaceDir;
  const path = resolve(base, target.path);
  if (target.optionalDir === undefined) return { path, scope: target.scope };

  return { path, optionalDir: resolve(roots.homeDir, target.optionalDir), scope: target.scope };
}

/** Resolves the portable registry install path under the supplied home directory. */
export function resolveRegistryInstallPath(roots: ContextInstallRoots): string {
  return resolve(roots.homeDir, CONTEXT_REGISTRY_INSTALL_TARGET.path);
}

/** Declarative copy mapping from a canonical source file to an installed path. */
export interface ContextInstallFileSpec {
  readonly from: string;
  readonly to: string;
  readonly optionalDir?: string;
}

/** Declarative pointer file with exact canonical text. */
export interface ContextInstallPointerSpec {
  readonly path: string;
  readonly content: string;
}

/** Declarative recursive directory sync mapping. */
export interface ContextInstallDirectorySpec {
  readonly from: string;
  readonly to: string;
}

/** Complete declarative install plan evaluated by drift/apply helpers. */
export interface ContextInstallPlan {
  readonly files: readonly ContextInstallFileSpec[];
  readonly directories?: readonly ContextInstallDirectorySpec[];
  readonly pointers?: readonly ContextInstallPointerSpec[];
}

/** Stable drift codes for installed-state comparison. */
export type ContextInstallDriftKind =
  | 'canonical-source-missing'
  | 'missing-installed-file'
  | 'stale-installed-file'
  | 'missing-directory-file'
  | 'stale-directory-file'
  | 'missing-pointer'
  | 'stale-pointer';

/** One difference between installed state and canonical install plan. */
export interface ContextInstallDrift {
  readonly kind: ContextInstallDriftKind;
  readonly path: string;
  readonly expectedFrom?: string;
}

/** Deterministic read-only installed-state report. */
export interface ContextInstallReport {
  readonly ok: boolean;
  readonly checked: number;
  readonly drift: readonly ContextInstallDrift[];
}

/** Result of applying an install plan. */
export interface ContextInstallApplyResult {
  readonly actions: readonly string[];
  readonly written: number;
  readonly skipped: number;
}

function listFiles(dir: string, base = dir): readonly string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .flatMap((entry) => {
      const full = join(dir, entry);
      return statSync(full).isDirectory() ? listFiles(full, base) : [relative(base, full)];
    })
    .sort();
}

function compareFile(
  from: string,
  to: string,
  drift: ContextInstallDrift[],
  missingKind: ContextInstallDriftKind,
  staleKind: ContextInstallDriftKind,
): number {
  if (!existsSync(from)) {
    drift.push({ kind: 'canonical-source-missing', path: from });
    return 1;
  }
  if (!existsSync(to)) {
    drift.push({ kind: missingKind, path: to, expectedFrom: from });
    return 1;
  }
  if (!readFileSync(from).equals(readFileSync(to))) {
    drift.push({ kind: staleKind, path: to, expectedFrom: from });
  }

  return 1;
}

/** Computes deterministic installed-state drift for files, directories, and pointers without mutations. */
export function computeContextInstallDrift(plan: ContextInstallPlan): ContextInstallReport {
  const drift: ContextInstallDrift[] = [];
  let checked = 0;

  for (const spec of plan.files) {
    if (spec.optionalDir !== undefined && !existsSync(spec.optionalDir)) continue;
    checked += compareFile(spec.from, spec.to, drift, 'missing-installed-file', 'stale-installed-file');
  }
  for (const dir of plan.directories ?? []) {
    if (!existsSync(dir.from)) {
      checked += 1;
      drift.push({ kind: 'canonical-source-missing', path: dir.from });
      continue;
    }
    for (const rel of listFiles(dir.from)) {
      checked += compareFile(join(dir.from, rel), join(dir.to, rel), drift, 'missing-directory-file', 'stale-directory-file');
    }
  }
  for (const pointer of plan.pointers ?? []) {
    checked += 1;
    if (!existsSync(pointer.path)) {
      drift.push({ kind: 'missing-pointer', path: pointer.path });
    } else if (readFileSync(pointer.path, 'utf8') !== pointer.content) {
      drift.push({ kind: 'stale-pointer', path: pointer.path });
    }
  }

  return { ok: drift.length === 0, checked, drift };
}

/** Applies an install plan (or reports actions only when `dryRun`); skips unchanged file copies. */
export function applyContextInstallPlan(
  plan: ContextInstallPlan,
  options: { readonly dryRun?: boolean; readonly log?: (action: string) => void } = {},
): ContextInstallApplyResult {
  const actions: string[] = [];
  let written = 0;
  let skipped = 0;
  const dryRun = Boolean(options.dryRun);
  const record = (action: string): void => {
    actions.push(action);
    options.log?.(`${dryRun ? '[dry-run] ' : ''}${action}`);
  };

  for (const spec of plan.files) {
    if (spec.optionalDir !== undefined && !existsSync(spec.optionalDir)) {
      skipped += 1;
      record(`skip (optional dir absent): ${spec.to}`);
      continue;
    }
    if (!existsSync(spec.from)) {
      skipped += 1;
      record(`skip (canonical source missing): ${spec.to}`);
      continue;
    }

    if (existsSync(spec.to) && readFileSync(spec.from).equals(readFileSync(spec.to))) continue;
    written += 1;
    record(`copy ${spec.from} -> ${spec.to}`);

    if (!dryRun) {
      mkdirSync(dirname(spec.to), { recursive: true });
      copyFileSync(spec.from, spec.to);
    }
  }

  for (const dir of plan.directories ?? []) {
    if (!existsSync(dir.from)) continue;
    for (const rel of listFiles(dir.from)) {
      const from = join(dir.from, rel);
      const to = join(dir.to, rel);
      if (existsSync(to) && readFileSync(from).equals(readFileSync(to))) continue;
      written += 1;
      record(`sync ${from} -> ${to}`);
      if (!dryRun) {
        mkdirSync(dirname(to), { recursive: true });
        cpSync(from, to, { force: true });
      }
    }
  }
  for (const pointer of plan.pointers ?? []) {
    if (existsSync(pointer.path) && readFileSync(pointer.path, 'utf8') === pointer.content) continue;
    written += 1;
    record(`write pointer -> ${pointer.path}`);
    if (!dryRun) {
      mkdirSync(dirname(pointer.path), { recursive: true });
      writeFileSync(pointer.path, pointer.content, 'utf8');
    }
  }

  return { actions, written, skipped };
}
