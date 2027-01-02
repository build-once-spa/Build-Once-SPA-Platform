import path from 'node:path';
import { defaultCommandRunner } from '../commandRunner.ts';
import { resolvePublisherProcessEnv } from '../config/defaults.ts';
import type { DiscoveredPackage } from '../types.ts';
import type { TarballAuditOptions, TarballAuditResult, TarballLeak } from './types.ts';

/** Default isolated npm cache directory used for `npm pack --dry-run --json` audits. */
export const DEFAULT_NPM_PACK_CACHE_DIR = '/tmp/npm-cache-audit';

const SECRET_OR_LOG_RE = /^(?:.*\/)?(?:\.env(?:\..*)?|\.npmrc|[^/]+\.(?:pem|key|log)|[^/]+\.local\.[^/]+)$/i;
const HANDOFF_DOC_RE = /(?:^|\/)HANDOFF[^/]*$/;

const classifyPackedFileLeak = (filePath: string, allowSourceMaps: boolean): string | null => {
  const norm = filePath.replace(/\\/g, '/').replace(/^\.\//, '');
  if (norm.startsWith('src/')) return 'raw src/ file leaked into npm tarball';
  if (/(?:^|\/)__(?:tests|fixtures)__\//.test(norm)) return 'test or fixture directory leaked into npm tarball';

  if (/\.(?:test|spec)\.[^/]+$/.test(norm)) return 'test/spec file leaked into npm tarball';
  if (norm.endsWith('.tsbuildinfo')) return 'TypeScript .tsbuildinfo cache leaked into npm tarball';
  if (norm.endsWith('.map') && !allowSourceMaps) return 'un-opted source map (.map) leaked into npm tarball';

  if (SECRET_OR_LOG_RE.test(norm) || HANDOFF_DOC_RE.test(norm)) {
    return 'sensitive config, key, handoff, or log file leaked into npm tarball';
  }
  return null;
};

const parseNpmPackJson = (rawStdout: string): { files: string[]; unpackedBytes: number } => {
  const parsed: unknown = JSON.parse(rawStdout);
  const first = Array.isArray(parsed) ? parsed[0] : parsed;
  if (typeof first !== 'object' || first === null || Array.isArray(first)) {
    throw new Error('Unexpected npm pack --json output shape.');
  }

  const filesRaw = Reflect.get(first, 'files');
  const unpackedSize = Reflect.get(first, 'unpackedSize');
  const files: string[] = [];

  if (Array.isArray(filesRaw)) {
    for (const entry of filesRaw) {
      if (typeof entry === 'object' && entry !== null) {
        const p = Reflect.get(entry, 'path');
        if (typeof p === 'string') files.push(p);
      }
    }
  }

  return { files, unpackedBytes: typeof unpackedSize === 'number' ? unpackedSize : 0 };
};

/** Validates fail-closed `"files"` allowlists and audits `npm pack --dry-run --json` output for tarball leaks. */
export const auditPackageTarball = async (
  pkg: DiscoveredPackage,
  options: TarballAuditOptions = {},
): Promise<TarballAuditResult> => {
  const errors: string[] = [];
  const leaks: TarballLeak[] = [];
  const filesField = pkg.manifest.files;
  const allowSourceMaps = Boolean(options.allowSourceMaps);

  if (!filesField || filesField.length === 0) {
    errors.push(`${pkg.name || pkg.dir}: missing fail-closed "files" allowlist in package.json (RFC-001-CLEAN-NPM-TARBALL).`);
  } else if (filesField.some((entry) => entry === 'src' || entry === 'src/' || entry === './src' || entry.startsWith('src/'))) {
    errors.push(`${pkg.name || pkg.dir}: "files" must not include "src" (RFC-001-CLEAN-NPM-TARBALL).`);
  }

  const runner = options.runner ?? defaultCommandRunner;
  const cacheDir = options.cacheDir ?? DEFAULT_NPM_PACK_CACHE_DIR;
  const env = options.env ?? resolvePublisherProcessEnv();
  const packRes = await runner('npm', ['pack', '--dry-run', '--json', '--cache', cacheDir], {
    cwd: pkg.dir,
    env,
  });

  if (!packRes.ok) {
    errors.push(`${pkg.name || path.basename(pkg.dir)}: npm pack --dry-run failed: ${packRes.stderr.trim() || `exit ${packRes.code}`}`);
    return {
      ok: false,
      packageName: pkg.name,
      fileCount: 0,
      unpackedBytes: 0,
      leaks,
      errors,
    };
  }

  let fileCount = 0;
  let unpackedBytes = 0;
  try {
    const parsed = parseNpmPackJson(packRes.stdout);
    fileCount = parsed.files.length;
    unpackedBytes = parsed.unpackedBytes;
    for (const packedPath of parsed.files) {
      const reason = classifyPackedFileLeak(packedPath, allowSourceMaps);
      if (reason) {
        leaks.push({ path: packedPath, reason });
        errors.push(`${pkg.name}: ${reason}: ${packedPath}`);
      }
    }
  } catch (err) {
    errors.push(`${pkg.name}: failed to parse npm pack --dry-run --json output: ${err instanceof Error ? err.message : String(err)}`);
  }

  return {
    ok: errors.length === 0 && leaks.length === 0,
    packageName: pkg.name,
    fileCount,
    unpackedBytes,
    leaks,
    errors,
  };
};
