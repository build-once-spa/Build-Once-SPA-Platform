/** Minimal R2 object bucket binding contract for Cloudflare Workers parity. */
export interface R2BucketBinding {
  get(key: string): Promise<{ body: string | Uint8Array; httpMetadata?: { contentType?: string } } | null>;
}

/** Worker environment bindings matching RFC-002 SpaHostingSpec capabilities. */
export interface CloudflareEdgeEnv {
  readonly SPA_BUCKET: R2BucketBinding;
  readonly PREVIEW_TOKEN?: string;
}

/** Minimal HTTP request surface for edge routing parity tests and Worker runtime. */
export interface EdgeRequestLike {
  readonly url: string;
  readonly headers: { get(name: string): string | null };
}

/** Structured edge response returned by `routeBuildOnceEdgeRequest`. */
export interface EdgeResponseLike {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly body: string | Uint8Array;
}

const STATIC_EXT_RE = /\.(?:js|mjs|css|map|png|jpg|jpeg|webp|svg|ico|woff2?|json|txt|xml)$/i;

const hasValidPreviewCookie = (cookieHeader: string | null, expectedToken: string): boolean => {
  if (!cookieHeader) return false;

  return cookieHeader
    .split(';')
    .map((part) => part.trim())
    .some((part) => part === `spa_preview_token=${expectedToken}`);
};

const resolveObjectKey = (pathname: string): { key: string; isHtml: boolean; isPreview: boolean } => {
  const previewMatch = /^(\/previews\/[^/]+)(\/.*)?$/.exec(pathname);
  if (previewMatch && previewMatch[1]) {
    const rest = previewMatch[2] ?? '/';
    if (STATIC_EXT_RE.test(rest)) {
      return { key: `${previewMatch[1].slice(1)}${rest}`, isHtml: false, isPreview: true };
    }

    return { key: `${previewMatch[1].slice(1)}/index.html`, isHtml: true, isPreview: true };
  }

  if (STATIC_EXT_RE.test(pathname)) {
    return { key: pathname.replace(/^\//, ''), isHtml: false, isPreview: false };
  }

  return { key: 'index.html', isHtml: true, isPreview: false };
};

/**
 * Cloud-agnostic Cloudflare Workers parity implementation of RFC-002 edge routing:
 * bare-prefix 302 normalization, 403 no-store preview gating, query-token HttpOnly cookie
 * bootstrap, X-Robots-Tag: noindex on previews, and RFC 8246 split cache headers.
 */
export const routeBuildOnceEdgeRequest = async (
  request: EdgeRequestLike,
  env: CloudflareEdgeEnv,
): Promise<EdgeResponseLike> => {
  const url = new URL(request.url);
  const { pathname } = url;

  if (/^\/previews\/[^/]+$/.test(pathname)) {
    return { status: 302, headers: { location: `${pathname}/${url.search}` }, body: '' };
  }

  const isPreview = pathname.startsWith('/previews/');
  if (isPreview && env.PREVIEW_TOKEN) {
    const queryToken = url.searchParams.get('preview_token');
    if (queryToken && queryToken === env.PREVIEW_TOKEN) {
      url.searchParams.delete('preview_token');
      const cleanPath = `${url.pathname}${url.search}`;
      return {
        status: 302,
        headers: {
          location: cleanPath,
          'set-cookie': `spa_preview_token=${env.PREVIEW_TOKEN}; HttpOnly; Secure; SameSite=Lax; Path=/previews/`,
          'cache-control': 'no-store',
        },
        body: '',
      };
    }

    if (!hasValidPreviewCookie(request.headers.get('cookie'), env.PREVIEW_TOKEN)) {
      return {
        status: 403,
        headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' },
        body: 'Preview access token required.',
      };
    }
  }

  const resolved = resolveObjectKey(pathname);
  const obj = await env.SPA_BUCKET.get(resolved.key);
  if (!obj) {
    return { status: 404, headers: { 'cache-control': 'no-store' }, body: 'Not Found' };
  }

  const headers: Record<string, string> = {
    'content-type': obj.httpMetadata?.contentType ?? (resolved.isHtml ? 'text/html; charset=utf-8' : 'application/octet-stream'),
    'cache-control':
      resolved.isHtml || resolved.key.endsWith('version.json')
        ? 'public, max-age=60, must-revalidate'
        : 'public, max-age=31536000, immutable',
  };
  if (resolved.isPreview) headers['x-robots-tag'] = 'noindex, nofollow';

  return { status: 200, headers, body: obj.body };
};
