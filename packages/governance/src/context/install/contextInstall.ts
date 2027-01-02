import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';
import type {
  ContextInstallApplyResult,
  ContextInstallDrift,
  ContextInstallDriftKind,
  ContextInstallPlan,
  ContextInstallReport,
} from './types.ts';

const isPythonCacheEntry = (name: string): boolean => name === '__pycache__' || name.endsWith('.pyc');

const isPythonCachePath = (filePath: string): boolean =>
  filePath.split(sep).includes('__pycache__') || basename(filePath).endsWith('.pyc');

const listFiles = (dir: string, base = dir): readonly string[] => {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .flatMap((entry) => {
      if (isPythonCacheEntry(entry)) return [];
      const full = join(dir, entry);
      return statSync(full).isDirectory() ? listFiles(full, base) : [relative(base, full)];
    })
    .sort();
};

const compareFile = (
  from: string,
  to: string,
  drift: ContextInstallDrift[],
  missingKind: ContextInstallDriftKind,
  staleKind: ContextInstallDriftKind,
): number => {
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
};

/** Computes deterministic installed-state drift for files, directories, and pointers without mutations. */
export const computeContextInstallDrift = (plan: ContextInstallPlan): ContextInstallReport => {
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
};

/** Applies an install plan (or reports actions only when `dryRun`); skips unchanged file copies. */
export const applyContextInstallPlan = (
  plan: ContextInstallPlan,
  options: { readonly dryRun?: boolean; readonly log?: (action: string) => void } = {},
): ContextInstallApplyResult => {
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
        cpSync(from, to, { force: true, filter: (src) => !isPythonCachePath(src) });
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
};
