import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import {
  extractHtmlRefs,
  loadOptionalManifest,
  parseStaticImports,
  toPosixRel,
} from './bundleGateManifest.ts';
import { scanDistPurityViolations } from './bundleGatePurity.ts';
import type {
  BundleChunkSummary,
  BundleGateOptions,
  BundleGateReport,
  BundleManifestChunk,
} from './types.ts';

/** Evaluates a built SPA `dist/` directory for eager-boot gzip budget, lazy-module isolation, and modulepreload tags. */
export const evaluateBundleGate = async (options: BundleGateOptions): Promise<BundleGateReport> => {
  const mode = options.mode ?? INVARIANT_RATCHET_MODE.ERROR;
  const distRel = options.distDir ?? 'dist';
  const distPath = path.resolve(options.rootDir, distRel);
  const maxEagerGzipKb = options.maxEagerGzipKb ?? 55;
  if (mode === INVARIANT_RATCHET_MODE.OFF) {
    return {
      ok: true, mode, distDir: distRel, entry: options.entry ?? '', maxEagerGzipKb,
      eagerRawBytes: 0, eagerGzipBytes: 0, eagerGzipKb: 0, eagerChunks: [], preloadedHrefs: [], violations: [], warnings: [],
    };
  }

  let html = '';
  try {
    html = await fs.readFile(path.join(distPath, 'index.html'), 'utf8');
  } catch {
    /* rfc-allow RFC-001-NO-EMPTY-CATCH: missing index.html is surfaced via missing entry violation */
  }

  const { entrySrc, preloadedHrefs } = extractHtmlRefs(html);
  const manifest = await loadOptionalManifest(path.resolve(options.rootDir, options.manifestPath ?? path.join(distRel, 'bundle-manifest.json')));
  const entry = toPosixRel(options.entry ?? entrySrc ?? manifest?.entry ?? '');
  const chunkMap = new Map<string, BundleManifestChunk>((manifest?.chunks ?? []).map((c) => [toPosixRel(c.fileName), c]));
  const issues: string[] = [];
  if (!entry) issues.push(`Could not determine entry module from ${distRel}/index.html or --entry.`);

  const visited = new Set<string>();
  const queue: string[] = entry ? [entry] : [];
  const buffers: Buffer[] = [];
  const eagerChunks: BundleChunkSummary[] = [];
  let eagerRawBytes = 0;

  while (queue.length > 0) {
    const file = queue.shift() ?? '';
    if (!file || visited.has(file)) continue;
    visited.add(file);

    let buf: Buffer;
    try { buf = await fs.readFile(path.join(distPath, file)); } catch {
      issues.push(`Missing eager chunk referenced by boot graph: ${file}`);
      continue;
    }

    const gz = zlib.gzipSync(buf, { level: 9 }).length;
    const meta = chunkMap.get(file);
    buffers.push(buf);
    eagerRawBytes += buf.length;
    eagerChunks.push({
      fileName: file,
      rawBytes: buf.length,
      gzipBytes: gz,
      gzipKb: Number((gz / 1024).toFixed(2)),
      moduleCount: meta?.moduleIds?.length ?? 0,
    });

    const deps = meta?.imports ? meta.imports.map(toPosixRel) : parseStaticImports(buf.toString('utf8'), file);
    for (const dep of deps) if (!visited.has(dep)) queue.push(dep);
  }

  const eagerGzipBytes = buffers.length > 0 ? zlib.gzipSync(Buffer.concat(buffers), { level: 9 }).length : 0;
  const eagerGzipKb = Number((eagerGzipBytes / 1024).toFixed(2));
  if (eagerGzipKb > maxEagerGzipKb) {
    issues.push(`Eager boot bundle ${eagerGzipKb} KB gzip exceeds budget ${maxEagerGzipKb} KB gzip.`);
  }

  for (const pattern of options.forbidEager ?? []) {
    const needle = pattern.trim().toLowerCase();
    if (!needle) continue;
    for (const file of visited) {
      const ids = chunkMap.get(file)?.moduleIds ?? [];
      if (file.toLowerCase().includes(needle) || ids.some((id) => id.toLowerCase().includes(needle))) {
        issues.push(`Forbidden lazy-only module "${pattern}" reached eager boot chunk "${file}".`);
        break;
      }
    }
  }

  for (const req of options.requirePreload ?? []) {
    const needle = req.trim().toLowerCase();
    if (needle && !preloadedHrefs.some((href) => href.toLowerCase().includes(needle))) {
      issues.push(`Missing required <link rel="modulepreload"> matching "${req}" in ${distRel}/index.html.`);
    }
  }

  if (!options.allowMockImports) {
    issues.push(...(await scanDistPurityViolations(distPath, manifest)));
  }

  return {
    ok: mode === INVARIANT_RATCHET_MODE.WARN ? true : issues.length === 0,
    mode, distDir: distRel, entry, maxEagerGzipKb, eagerRawBytes, eagerGzipBytes, eagerGzipKb,
    eagerChunks, preloadedHrefs,
    violations: mode === INVARIANT_RATCHET_MODE.ERROR ? issues : [],
    warnings: mode === INVARIANT_RATCHET_MODE.WARN ? issues : [],
  };
};
