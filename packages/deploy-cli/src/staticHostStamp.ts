import fs from 'node:fs/promises';
import path from 'node:path';

/** Built-in static hosting platform identifiers supported by `stampStaticHost`. */
export type StaticHostPlatform =
  | 'github-pages'
  | 'cloudflare-pages'
  | 'netlify'
  | 's3-cloudfront'
  | 'firebase-hosting';

/** Normalized context handed to a platform adapter when stamping a built `dist/` bundle. */
export interface StaticHostStampContext {
  readonly distDir: string;
  readonly basePath: string;
  readonly stampedHtml: string;
  readonly indexFile: string;
}

/** Injectable platform adapter contract emitting host-specific fallback/routing files. */
export interface StaticHostPlatformAdapter {
  readonly id: string;
  apply(ctx: StaticHostStampContext): Promise<readonly string[]>;
}

/** Input options for `stampStaticHost` supporting built-in or custom injected adapters. */
export interface StampStaticHostOptions {
  readonly distDir: string;
  readonly platform?: StaticHostPlatform | string;
  readonly basePath?: string;
  readonly indexFile?: string;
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
export function normalizeStaticBasePath(raw: string | undefined): string {
  const trimmed = String(raw ?? '/').trim();
  if (!trimmed || trimmed === '/') return '/';

  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.replace(/\/+$/, '') || '/';
}

/**
 * Injects or updates `<meta name="app-base-path" content="..." />` directly after `<head>`
 * so `@build-once-spa/runtime-base-path` resolves subpaths before any script executes.
 */
export function injectBasePathMeta(html: string, basePath: string): string {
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
}

/** Built-in injectable static host adapters keyed by platform ID. */
export const STATIC_HOST_ADAPTERS: Readonly<Record<StaticHostPlatform, StaticHostPlatformAdapter>> = Object.freeze({
  'github-pages': {
    id: 'github-pages',
    async apply(ctx) {
      const fallbackPath = path.join(ctx.distDir, '404.html');
      const noJekyllPath = path.join(ctx.distDir, '.nojekyll');
      await fs.writeFile(fallbackPath, ctx.stampedHtml, 'utf8');
      await fs.writeFile(noJekyllPath, '', 'utf8');
      return ['404.html', '.nojekyll'];
    },
  },
  'cloudflare-pages': {
    id: 'cloudflare-pages',
    async apply(ctx) {
      const target = ctx.basePath === '/' ? `/${ctx.indexFile}` : `${ctx.basePath}/${ctx.indexFile}`;
      const redirects = `/* ${target} 200\n`;
      await fs.writeFile(path.join(ctx.distDir, '_redirects'), redirects, 'utf8');
      return ['_redirects'];
    },
  },
  netlify: {
    id: 'netlify',
    async apply(ctx) {
      const target = ctx.basePath === '/' ? `/${ctx.indexFile}` : `${ctx.basePath}/${ctx.indexFile}`;
      await fs.writeFile(path.join(ctx.distDir, '_redirects'), `/* ${target} 200\n`, 'utf8');
      return ['_redirects'];
    },
  },
  's3-cloudfront': {
    id: 's3-cloudfront',
    async apply() {
      // SPA fallback is enforced by CloudFront Function / custom error response.
      return [];
    },
  },
  'firebase-hosting': {
    id: 'firebase-hosting',
    async apply(ctx) {
      const destination = ctx.basePath === '/' ? `/${ctx.indexFile}` : `${ctx.basePath}/${ctx.indexFile}`;
      const firebaseConfig = {
        hosting: {
          public: '.',
          ignore: ['firebase.json', '**/.*', '**/node_modules/**'],
          rewrites: [{ source: '**', destination }],
          headers: [
            {
              source: '/assets/**',
              headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
            },
            {
              source: '/{index.html,version.json}',
              headers: [{ key: 'Cache-Control', value: 'public, max-age=300, must-revalidate' }],
            },
          ],
        },
      };

      await fs.writeFile(path.join(ctx.distDir, 'firebase.json'), `${JSON.stringify(firebaseConfig, null, 2)}\n`, 'utf8');
      return ['firebase.json'];
    },
  },
});

/**
 * Stamps an already-built `dist/` SPA bundle for any target static hosting platform
 * without rebuilding JS/CSS artifacts (RFC-002 §2.5 build-once promotion).
 */
export async function stampStaticHost(options: StampStaticHostOptions): Promise<StampStaticHostResult> {
  if (!options.distDir) {
    throw new TypeError('stampStaticHost requires a non-empty distDir.');
  }

  const distDir = path.resolve(options.distDir);
  const indexFile = options.indexFile ?? 'index.html';
  const basePath = normalizeStaticBasePath(options.basePath);

  const adapter =
    options.adapter ??
    STATIC_HOST_ADAPTERS[(options.platform ?? 's3-cloudfront') as StaticHostPlatform];
  if (!adapter) {
    const supported = Object.keys(STATIC_HOST_ADAPTERS).join(', ');
    throw new Error(`Unsupported static host platform "${String(options.platform)}". Expected one of: ${supported}`);
  }

  const indexPath = path.join(distDir, indexFile);
  const rawHtml = await fs.readFile(indexPath, 'utf8');
  const stampedHtml = injectBasePathMeta(rawHtml, basePath);
  await fs.writeFile(indexPath, stampedHtml, 'utf8');

  const extraFiles = await adapter.apply({ distDir, basePath, stampedHtml, indexFile });
  return Object.freeze({
    ok: true,
    platform: adapter.id,
    distDir,
    basePath,
    filesWritten: Object.freeze([indexFile, ...extraFiles]),
  });
}
