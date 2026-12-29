import fs from 'node:fs/promises';
import path from 'node:path';
import { writeFirebaseHostingArtifacts } from './firebaseJsonBuilder.ts';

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

/** Resolves a built-in static host adapter by platform ID without unsafe index casts. */
export const resolveStaticHostAdapter = (platform: string): StaticHostPlatformAdapter | undefined => {
  switch (platform) {
    case 'github-pages':
    case 'cloudflare-pages':
    case 'netlify':
    case 's3-cloudfront':
    case 'firebase-hosting':
      return STATIC_HOST_ADAPTERS[platform];
    default:
      return undefined;
  }
};
