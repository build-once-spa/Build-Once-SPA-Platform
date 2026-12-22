import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { FIREBASE_SPARK_QUOTAS } from './hostingTypes.ts';
import type { SparkQuotaEvaluation } from './hostingTypes.ts';

/** Minimal fetch interface enabling deterministic offline wire testing for Firebase Hosting REST v1beta1. */
export type HostingFetchLike = (
  url: string,
  init?: { readonly method?: string; readonly headers?: Record<string, string>; readonly body?: BodyInit; readonly signal?: AbortSignal },
) => Promise<{ readonly ok: boolean; readonly status: number; text(): Promise<string> }>;

/** Configuration for `createFirebaseHostingRestClient` supporting keyless GCP WIF Bearer tokens. */
export interface FirebaseRestClientOptions {
  readonly apiBaseUrl?: string;
  readonly accessToken?: string;
  readonly timeoutMs?: number;
  readonly fetchImpl?: HostingFetchLike;
}

/** Static file entry uploaded to Firebase Hosting via gzipped SHA-256 content addressing. */
export interface StaticUploadFile {
  readonly path: string;
  readonly content: Buffer | Uint8Array | string;
}

/** Evaluates a set of static files against verified Firebase Hosting Spark free-tier hard caps. */
export function evaluateFirebaseSparkQuotas(
  entries: readonly { readonly path: string; readonly sizeBytes: number }[],
): SparkQuotaEvaluation {
  let totalBytes = 0;
  let maxFileBytes = 0;
  const violations: string[] = [];

  for (const item of entries) {
    totalBytes += item.sizeBytes;
    if (item.sizeBytes > maxFileBytes) maxFileBytes = item.sizeBytes;
    if (item.sizeBytes > FIREBASE_SPARK_QUOTAS.maxSingleFileBytes) {
      violations.push(`File "${item.path}" (${item.sizeBytes} B) exceeds Spark 2 GiB single-file limit.`);
    }
  }

  if (totalBytes > FIREBASE_SPARK_QUOTAS.maxStorageBytes) {
    violations.push(`Total bundle (${totalBytes} B) exceeds Spark 10 GiB free storage cap.`);
  }

  return { ok: violations.length === 0, totalBytes, maxFileBytes, violations };
}

/** Creates a dual-mode Firebase Hosting REST v1beta1 client (`FIREBASE_HOSTING_LIVE_URL` + keyless WIF token). */
export function createFirebaseHostingRestClient(options: FirebaseRestClientOptions = {}) {
  const apiBase = (
    options.apiBaseUrl ?? process.env['FIREBASE_HOSTING_LIVE_URL'] ?? 'https://firebasehosting.googleapis.com'
  ).replace(/\/+$/, '');
  const token = options.accessToken ?? process.env['GOOGLE_OAUTH_ACCESS_TOKEN'] ?? process.env['CLOUDSDK_AUTH_ACCESS_TOKEN'];
  const timeoutMs = options.timeoutMs ?? 15000;
  const fetchImpl: HostingFetchLike = options.fetchImpl ?? ((u, init) => fetch(u, init));

  async function apiJson<T>(method: string, endpoint: string, body?: Record<string, unknown>): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body) headers['Content-Type'] = 'application/json';

    const res = await fetchImpl(`${apiBase}${endpoint}`, {
      method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`Firebase Hosting API ${method} ${endpoint} failed (${res.status}): ${text.slice(0, 200)}`);

    return (text ? JSON.parse(text) : {}) as T;
  }

  return {
    async upsertPreviewChannel(siteId: string, channelId: string, ttlSeconds = FIREBASE_SPARK_QUOTAS.defaultPreviewTtlSeconds): Promise<{ readonly name: string; readonly url: string }> {
      const site = encodeURIComponent(siteId);
      const chan = encodeURIComponent(channelId);
      const body = { ttl: `${ttlSeconds}s` };

      try {
        return await apiJson<{ readonly name: string; readonly url: string }>('POST', `/v1beta1/sites/${site}/channels?channelId=${chan}`, body);
      } catch {
        return apiJson<{ readonly name: string; readonly url: string }>('PATCH', `/v1beta1/sites/${site}/channels/${chan}?updateMask=ttl`, body);
      }
    },

    async deletePreviewChannel(siteId: string, channelId: string): Promise<void> {
      await apiJson('DELETE', `/v1beta1/sites/${encodeURIComponent(siteId)}/channels/${encodeURIComponent(channelId)}`);
    },

    async deployStaticFiles(
      siteId: string,
      files: readonly StaticUploadFile[],
      opts: { readonly channelId?: string; readonly message?: string } = {},
    ): Promise<{ readonly versionName: string; readonly releaseName: string; readonly uploadedCount: number }> {
      const prepared = files.map((f) => {
        const raw = typeof f.content === 'string' ? Buffer.from(f.content, 'utf8') : Buffer.from(f.content);
        const gz = gzipSync(raw);
        const hash = createHash('sha256').update(gz).digest('hex');
        const normalizedPath = f.path.startsWith('/') ? f.path : `/${f.path}`;
        return { path: normalizedPath, sizeBytes: raw.byteLength, gz, hash };
      });

      const quota = evaluateFirebaseSparkQuotas(prepared);
      if (!quota.ok) throw new Error(`Firebase Spark quota exceeded: ${quota.violations.join('; ')}`);

      const site = encodeURIComponent(siteId);
      const ver = await apiJson<{ readonly name: string }>('POST', `/v1beta1/sites/${site}/versions`, {
        config: { rewrites: [{ glob: '**', path: '/index.html' }] },
      });

      const filesMap: Record<string, string> = {};
      for (const item of prepared) filesMap[item.path] = item.hash;
      const pop = await apiJson<{ readonly uploadRequiredHashes?: readonly string[]; readonly uploadUrl?: string }>(
        'POST', `/v1beta1/${ver.name}:populateFiles`, { files: filesMap },
      );

      let uploadedCount = 0;
      const required = new Set(pop.uploadRequiredHashes ?? []);
      if (pop.uploadUrl && required.size > 0) {
        for (const item of prepared) {
          if (!required.has(item.hash)) continue;
          const headers: Record<string, string> = { 'Content-Type': 'application/octet-stream' };
          if (token) headers.Authorization = `Bearer ${token}`;
          const up = await fetchImpl(`${pop.uploadUrl}/${item.hash}`, { method: 'POST', headers, body: new Uint8Array(item.gz), signal: AbortSignal.timeout(timeoutMs) });
          if (!up.ok) throw new Error(`Upload failed for ${item.path} (${up.status}).`);
          uploadedCount += 1;
        }
      }

      await apiJson('PATCH', `/v1beta1/${ver.name}?update_mask=status`, { status: 'FINALIZED' });
      const releaseBase = opts.channelId
        ? `/v1beta1/sites/${site}/channels/${encodeURIComponent(opts.channelId)}/releases`
        : `/v1beta1/sites/${site}/releases`;
      const rel = await apiJson<{ readonly name: string }>(
        'POST', `${releaseBase}?versionName=${encodeURIComponent(ver.name)}`, opts.message ? { message: opts.message } : {},
      );

      return { versionName: ver.name, releaseName: rel.name, uploadedCount };
    },

    async rollbackToCommitSha(siteId: string, targetShaOrVersion: string, channelId = 'live'): Promise<{ readonly versionName: string; readonly releaseName: string }> {
      const site = encodeURIComponent(siteId);
      const base = channelId === 'live'
        ? `/v1beta1/sites/${site}/releases`
        : `/v1beta1/sites/${site}/channels/${encodeURIComponent(channelId)}/releases`;
      const list = await apiJson<{ readonly releases?: ReadonlyArray<{ readonly message?: string; readonly version?: { readonly name?: string } }> }>('GET', base);

      const match = (list.releases ?? []).find(
        (r) => r.version?.name === targetShaOrVersion || (r.message ?? '').includes(targetShaOrVersion),
      );
      const versionName = match?.version?.name;
      if (!versionName) throw new Error(`No Firebase Hosting release found matching "${targetShaOrVersion}" on site "${siteId}".`);

      const rel = await apiJson<{ readonly name: string }>(
        'POST', `${base}?versionName=${encodeURIComponent(versionName)}`, { message: `rollback:${targetShaOrVersion}` },
      );
      return { versionName, releaseName: rel.name };
    },
  };
}
