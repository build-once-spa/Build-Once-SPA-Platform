import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseCliArgs, printStartupBanner } from './cliArgs.ts';
import {
  compileEdgeHandler,
  sendEdgeResponse,
  type LocalEdgeServerOptions,
} from './edgeRuntime.ts';
import {
  CONTENT_TYPES,
  mapUriToDisk,
  parseCookies,
  parseHeaders,
  parseQueryString,
  resolveCacheControl,
} from './httpParsers.ts';

export type { LocalEdgeServerOptions };

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_FIXTURE_ROOT = path.join(__dirname, 'fixture');

export const createLocalEdgeServer = (options: LocalEdgeServerOptions = {}): http.Server => {
  const stableRoot = path.resolve(
    options.stableRoot ?? path.join(DEFAULT_FIXTURE_ROOT, 'stable'),
  );
  const previewRoot = path.resolve(options.previewRoot ?? stableRoot);
  const canaryRoot = path.resolve(
    options.canaryRoot ?? path.join(DEFAULT_FIXTURE_ROOT, 'canary'),
  );
  const canaryReleasePath =
    options.canary?.canaryReleasePath ?? '/releases/v2.5.0-rc1';

  const edgeHandler = compileEdgeHandler({
    subpathRoots: options.subpathRoots ?? ['previews', 'releases'],
    previewPrefix: options.previewPrefix ?? 'previews',
    ...(options.previewAccessControl !== undefined
      ? { previewAccessControl: options.previewAccessControl }
      : {}),
    ...(options.canary !== undefined ? { canary: options.canary } : {}),
  });

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      const forwardedIp = req.headers['x-forwarded-for'];
      const viewerIp =
        typeof forwardedIp === 'string'
          ? (forwardedIp.split(',')[0] ?? '').trim()
          : req.socket.remoteAddress || '127.0.0.1';

      const result = edgeHandler({
        viewer: { ip: viewerIp },
        request: {
          method: req.method || 'GET',
          uri: url.pathname,
          querystring: parseQueryString(url.searchParams),
          headers: parseHeaders(req.headers),
          cookies: parseCookies(req.headers.cookie),
        },
      });

      if (result && typeof result.statusCode === 'number') {
        sendEdgeResponse(res, result);
        return;
      }

      const rewrittenUri = result.uri || '/';
      const { baseDir, filePath } = mapUriToDisk(rewrittenUri, {
        stableRoot,
        previewRoot,
        canaryRoot,
        canaryReleasePath,
        hasCanary: Boolean(options.canary),
      });

      if (filePath !== baseDir && !filePath.startsWith(`${baseDir}${path.sep}`)) {
        res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
      }

      const content = await fs.readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      const previewPrefix = (options.previewPrefix ?? 'previews').replace(/^\/+|\/+$/g, '');

      const isPreviewRequest =
        url.pathname === `/${previewPrefix}` ||
        url.pathname.startsWith(`/${previewPrefix}/`);
      const responseHeaders: Record<string, string> = {
        'content-type': CONTENT_TYPES[ext] || 'application/octet-stream',
        'cache-control': resolveCacheControl(rewrittenUri),
        'x-simulated-origin-uri': rewrittenUri,
      };

      if (isPreviewRequest) {
        responseHeaders['x-robots-tag'] = 'noindex, nofollow';
      }

      res.writeHead(200, responseHeaders);
      res.end(content);
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'code' in err && err.code === 'ENOENT') {
        res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found in simulated S3 origin');
        return;
      }
      res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
      res.end(`Internal Error: ${err instanceof Error ? err.message : String(err)}`);
    }
  });
};

export const startLocalEdgeCli = (argv: readonly string[] = process.argv.slice(2)): void => {
  const cli = parseCliArgs(argv);
  const serverOptions: LocalEdgeServerOptions = {
    ...(cli.dist ? { stableRoot: cli.dist, previewRoot: cli.dist } : {}),
    ...(cli.previewToken
      ? { previewAccessControl: { allowedTokens: [cli.previewToken] } }
      : {}),
    ...(cli.canaryPct !== undefined
      ? { canary: { canaryReleasePath: cli.canaryRelease, rolloutPercentage: cli.canaryPct } }
      : {}),
  };

  createLocalEdgeServer(serverOptions).listen(cli.port, '127.0.0.1', () => {
    printStartupBanner(cli);
  });
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startLocalEdgeCli();
}
