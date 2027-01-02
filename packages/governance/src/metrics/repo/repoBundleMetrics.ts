import { execFileSync, spawnSync } from 'node:child_process';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import type {
  DistDirMetric,
  PackTarballMetric,
  RepoBundleSpaceMetrics,
  TimedCommandResult,
} from './repoMetricsModel.ts';

const AUTO_DIST_NAMES: readonly string[] = [
  'dist', 'dist-lib', 'dist-legacy', 'dist-packages', 'dist-workbench', 'build', 'out',
];

const isRecord = (val: unknown): val is Record<string, unknown> =>
  typeof val === 'object' && val !== null && !Array.isArray(val);

const walkFiles = (dir: string, out: string[] = []): string[] => {
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
};

const measureDistDir = (rootDir: string, absDir: string): DistDirMetric => {
  const files = walkFiles(absDir);
  let rawBytes = 0;
  let gzipBytes = 0;

  for (const file of files) {
    const buf = fs.readFileSync(file);
    rawBytes += buf.length;
    gzipBytes += zlib.gzipSync(buf, { level: 9 }).length;
  }
  const rel = path.relative(rootDir, absDir).replace(/\\/g, '/') || '.';
  return {
    path: rel,
    fileCount: files.length,
    rawBytes,
    gzipBytes,
  };
};

const defaultPackRunner = (pkgDir: string): PackTarballMetric | null => {
  const pkgPath = path.join(pkgDir, PACKAGE_MANIFEST_FILENAME);
  if (!fs.existsSync(pkgPath)) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  } catch {
    return null;
  }
  if (!isRecord(parsed) || parsed['private'] === true || typeof parsed['name'] !== 'string') return null;

  try {
    const raw = execFileSync('npm', ['pack', '--dry-run', '--json'], {
      cwd: pkgDir, encoding: 'utf8', timeout: 30_000, stdio: [STDIO_MODE.IGNORE, STDIO_MODE.PIPE, STDIO_MODE.PIPE],
    });
    const arr: unknown = JSON.parse(raw);

    const first = Array.isArray(arr) ? arr[0] : undefined;
    if (!isRecord(first)) return null;

    const size = typeof first['size'] === 'number' ? first['size'] : 0;
    const unpacked = typeof first['unpackedSize'] === 'number' ? first['unpackedSize'] : 0;
    const files = Array.isArray(first['files']) ? first['files'].length : 0;

    return {
      name: parsed['name'],
      dir: pkgDir,
      tarballBytes: size,
      unpackedBytes: unpacked,
      entryCount: files,
    };
  } catch {
    return null;
  }
};

/** Collects raw/gzip dist output bytes and optional `npm pack --dry-run --json` tarball metrics. */
export const collectRepoBundleSpace = (
  rootDir: string,
  pkgDirs: readonly string[],
  options: {
    readonly distDirs?: readonly string[];
    readonly pack?: boolean;
    readonly packRunner?: (pkgDir: string) => PackTarballMetric | null;
  } = {},
): RepoBundleSpaceMetrics => {
  const resolvedRoot = path.resolve(rootDir);
  const candidateDirs = new Set<string>();
  const baseDirs = pkgDirs.length > 0 ? pkgDirs : [resolvedRoot];

  for (const base of baseDirs) {
    for (const name of AUTO_DIST_NAMES) candidateDirs.add(path.resolve(base, name));
  }
  for (const custom of options.distDirs ?? []) {
    candidateDirs.add(path.resolve(resolvedRoot, custom));
  }

  const distDirs = [...candidateDirs]
    .filter((d) => fs.existsSync(d) && fs.statSync(d).isDirectory())
    .sort()
    .map((d) => measureDistDir(resolvedRoot, d));

  const tarballs: PackTarballMetric[] = [];
  if (options.pack) {
    const runPack = options.packRunner ?? defaultPackRunner;
    for (const pkgDir of pkgDirs) {
      const hit = runPack(pkgDir);
      if (hit) tarballs.push({ ...hit, dir: path.relative(resolvedRoot, pkgDir).replace(/\\/g, '/') || '.' });
    }
  }

  return {
    distDirs,
    totalRawBytes: distDirs.reduce((sum, d) => sum + d.rawBytes, 0),
    totalGzipBytes: distDirs.reduce((sum, d) => sum + d.gzipBytes, 0),
    totalDistFiles: distDirs.reduce((sum, d) => sum + d.fileCount, 0),
    tarballs,
    totalTarballBytes: tarballs.reduce((sum, t) => sum + t.tarballBytes, 0),
    totalTarballEntries: tarballs.reduce((sum, t) => sum + t.entryCount, 0),
  };
};

/** Executes optional verification commands sequentially and records deterministic durations. */
export const runTimedCommands = (
  rootDir: string,
  commands: readonly string[],
  customRunner?: (cmd: string, cwd: string) => TimedCommandResult,
): readonly TimedCommandResult[] =>
  commands.map((command) => {
    if (customRunner) return customRunner(command, rootDir);
    const start = performance.now();
    const res = spawnSync(command, {
      cwd: rootDir,
      shell: true,
      stdio: STDIO_MODE.PIPE,
      encoding: 'utf8',
    });

    return {
      command,
      ok: res.status === 0,
      exitCode: res.status,
      durationMs: Math.round(performance.now() - start),
    };
  });
