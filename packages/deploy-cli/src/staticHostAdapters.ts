import fs from 'node:fs/promises';
import path from 'node:path';
import { writeFirebaseHostingArtifacts } from './firebaseJsonBuilder.ts';

/** Canonical built-in static hosting platform identifiers supported by `stampStaticHost`. */
export const STATIC_HOST_PLATFORM = /*#__PURE__*/ Object.freeze({
  GITHUB_PAGES: 'github-pages',
  CLOUDFLARE_PAGES: 'cloudflare-pages',
  NETLIFY: 'netlify',
  S3_CLOUDFRONT: 's3-cloudfront',
  FIREBASE_HOSTING: 'firebase-hosting',
} as const);

/** Built-in static hosting platform identifiers supported by `stampStaticHost`. */
export type StaticHostPlatform =
  (typeof STATIC_HOST_PLATFORM)[keyof typeof STATIC_HOST_PLATFORM];

/** Normalized context handed to a platform adapter when stamping a built `dist/` bundle. */
export interface StaticHostStampContext {
  readonly distDir: string;
  readonly basePath: string;
  readonly stampedHtml: string;
  readonly indexFile: string;
  readonly siteId?: string;
  readonly projectId?: string;
}

/** Injectable platform adapter contract emitting host-specific fallback/routing files. */
export interface StaticHostPlatformAdapter {
  readonly id: string;
  apply(ctx: StaticHostStampContext): Promise<readonly string[]>;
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
      return writeFirebaseHostingArtifacts(ctx);
    },
  },
});

const STATIC_HOST_ADAPTER_MAP: ReadonlyMap<string, StaticHostPlatformAdapter> = new Map(
  Object.entries(STATIC_HOST_ADAPTERS),
);

/** Resolves a built-in static host adapter by platform ID without unsafe index casts. */
export const resolveStaticHostAdapter = (platform: string): StaticHostPlatformAdapter | undefined => {
  return STATIC_HOST_ADAPTER_MAP.get(platform);
};
