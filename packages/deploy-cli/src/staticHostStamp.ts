import fs from 'node:fs/promises';
import path from 'node:path';
import {
  STATIC_HOST_ADAPTERS,
  resolveStaticHostAdapter,
  type StaticHostPlatform,
  type StaticHostPlatformAdapter,
  type StaticHostStampContext,
} from './staticHostAdapters.ts';

export { STATIC_HOST_ADAPTERS };
export type { StaticHostPlatform, StaticHostPlatformAdapter, StaticHostStampContext };

/** Input options for `stampStaticHost` supporting built-in or custom injected adapters. */
export interface StampStaticHostOptions {
  readonly distDir: string;
  readonly platform?: StaticHostPlatform | string;
  readonly basePath?: string;
  readonly indexFile?: string;
  readonly siteId?: string;
  readonly projectId?: string;
  readonly adapter?: StaticHostPlatformAdapter;
}

/** Structured result returned after stamping `index.html` and emitting platform routing files. */
export interface StampStaticHostResult {
  readonly ok: true;
  readonly platform: string;
  readonly distDir: string;
  readonly basePath: string;
  readonly filesWritten: readonly string[];
}

/** Normalizes a runtime base path (e.g. `repo` -> `/repo`, `/` -> `/`, trims trailing slash). */
export const normalizeStaticBasePath = (raw: string | undefined): string => {
  const trimmed = String(raw ?? '/').trim();
  if (!trimmed || trimmed === '/') return '/';

  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.replace(/\/+$/, '') || '/';
};

/**
 * Injects or updates `<meta name="app-base-path" content="..." />` directly after `<head>`
 * so `@build-once-spa/runtime-base-path` resolves subpaths before any script executes.
 */
export const injectBasePathMeta = (html: string, basePath: string): string => {
  const normalized = normalizeStaticBasePath(basePath);
  const metaTag = `<meta name="app-base-path" content="${normalized}" />`;
  const existingPattern = /<meta\s+name=["']app-base-path["'][^>]*>/i;

  if (existingPattern.test(html)) {
    return html.replace(existingPattern, metaTag);
  }

  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head([^>]*)>/i, `<head$1>\n    ${metaTag}`);
  }

  return `${metaTag}\n${html}`;
};

/**
 * Stamps an already-built `dist/` SPA bundle for any target static hosting platform
 * without rebuilding JS/CSS artifacts (RFC-002 §2.5 build-once promotion).
 */
export const stampStaticHost = async (options: StampStaticHostOptions): Promise<StampStaticHostResult> => {
  if (!options.distDir) {
    throw new TypeError('stampStaticHost requires a non-empty distDir.');
  }

  const distDir = path.resolve(options.distDir);
  const indexFile = options.indexFile ?? 'index.html';
  const basePath = normalizeStaticBasePath(options.basePath);

  const adapter = options.adapter ?? resolveStaticHostAdapter(options.platform ?? 's3-cloudfront');
  if (!adapter) {
    const supported = Object.keys(STATIC_HOST_ADAPTERS).join(', ');
    throw new Error(`Unsupported static host platform "${String(options.platform)}". Expected one of: ${supported}`);
  }

  const indexPath = path.join(distDir, indexFile);
  const rawHtml = await fs.readFile(indexPath, 'utf8');
  const stampedHtml = injectBasePathMeta(rawHtml, basePath);
  await fs.writeFile(indexPath, stampedHtml, 'utf8');

  const extraFiles = await adapter.apply({
    distDir,
    basePath,
    stampedHtml,
    indexFile,
    ...(options.siteId ? { siteId: options.siteId } : {}),
    ...(options.projectId ? { projectId: options.projectId } : {}),
  });
  return Object.freeze({
    ok: true,
    platform: adapter.id,
    distDir,
    basePath,
    filesWritten: Object.freeze([indexFile, ...extraFiles]),
  });
};
