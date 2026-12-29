import fs from 'node:fs/promises';
import type { BundleManifestChunk, BundleManifestLike } from './types.ts';

export const toPosixRel = (raw: string): string =>
  raw.trim().split('\\').join('/').replace(/^\.\//, '').replace(/^\/+/, '');

const toStringList = (val: unknown): readonly string[] | undefined =>
  Array.isArray(val) ? val.filter((x): x is string => typeof x === 'string') : undefined;

export const extractHtmlRefs = (html: string): { entrySrc: string | null; preloadedHrefs: string[] } => {
  const preloadedHrefs: string[] = [];
  let entrySrc: string | null = null;
  for (const m of html.matchAll(/<script\b[^>]*type=["']module["'][^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)) {
    if (!entrySrc && m[1]) entrySrc = toPosixRel(m[1]);
  }
  for (const m of html.matchAll(/<link\b[^>]*rel=["']modulepreload["'][^>]*\bhref=["']([^"']+)["'][^>]*>/gi)) {
    if (m[1]) preloadedHrefs.push(toPosixRel(m[1]));
  }
  return { entrySrc, preloadedHrefs };
};

export const parseStaticImports = (code: string, chunkFile: string): string[] => {
  const lastSlash = chunkFile.lastIndexOf('/');
  const dir = lastSlash === -1 ? '' : chunkFile.slice(0, lastSlash);
  const refs = new Set<string>();
  const staticPattern = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?["'](\.[^"']+)["']|import\s*["'](\.[^"']+)["']/g;

  for (const m of code.matchAll(staticPattern)) {
    const spec = m[1] ?? m[2];
    if (!spec) continue;

    const joined = dir ? `${dir}/${spec}` : spec;
    const parts: string[] = [];
    for (const seg of joined.split('/')) {
      if (seg === '.' || !seg) continue;
      if (seg === '..') parts.pop();
      else parts.push(seg);
    }

    refs.add(parts.join('/'));
  }
  return [...refs];
};

const parseManifestChunk = (raw: unknown): BundleManifestChunk | null => {
  if (!raw || typeof raw !== 'object') return null;
  const fileName = Reflect.get(raw, 'fileName');
  if (typeof fileName !== 'string') return null;

  const isEntry = Reflect.get(raw, 'isEntry');
  const imports = toStringList(Reflect.get(raw, 'imports'));
  const dynamicImports = toStringList(Reflect.get(raw, 'dynamicImports'));
  const moduleIds = toStringList(Reflect.get(raw, 'moduleIds'));

  return {
    fileName,
    ...(typeof isEntry === 'boolean' ? { isEntry } : {}),
    ...(imports ? { imports } : {}),
    ...(dynamicImports ? { dynamicImports } : {}),
    ...(moduleIds ? { moduleIds } : {}),
  };
};

export const loadOptionalManifest = async (manifestFile: string): Promise<BundleManifestLike | null> => {
  try {
    const parsed: unknown = JSON.parse(await fs.readFile(manifestFile, 'utf8'));
    if (!parsed || typeof parsed !== 'object') return null;
    const rawChunks = Reflect.get(parsed, 'chunks');
    if (!Array.isArray(rawChunks)) return null;

    const entry = Reflect.get(parsed, 'entry');
    const chunks = rawChunks.map(parseManifestChunk).filter((c): c is BundleManifestChunk => c !== null);
    return { ...(typeof entry === 'string' ? { entry } : {}), chunks };
  } catch {
    /* rfc-allow RFC-001-NO-EMPTY-CATCH: manifest is optional; static ESM fallback handles dist/ without manifest */
  }
  return null;
};
