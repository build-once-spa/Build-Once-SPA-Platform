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

/** Normalized Firebase Hosting preview channel metadata from the v1beta1 channels API. */
export interface FirebasePreviewChannelInfo {
  readonly channelId: string;
  readonly name: string;
  readonly url?: string;
  readonly createTime?: string;
  readonly expireTime?: string;
  readonly ttl?: string;
}

/** Options controlling bounded quota-aware preview channel creation. */
export interface EnsurePreviewChannelOptions {
  readonly openPrNumbers?: readonly number[];
  readonly maxEvictions?: number;
  readonly onEvict?: (channelId: string) => void;
}

/** Result of ensuring a preview channel, including any stale channels evicted to satisfy quota. */
export interface EnsurePreviewChannelResult {
  readonly name: string;
  readonly url: string;
  readonly evictedChannelIds: readonly string[];
}

/** Static file entry uploaded to Firebase Hosting via gzipped SHA-256 content addressing. */
export interface StaticUploadFile {
  readonly path: string;
  readonly content: Buffer | Uint8Array | string;
}

class FirebaseHostingApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = 'FirebaseHostingApiError';
    this.status = status;
    this.body = body;
  }
}

function isQuotaExceeded(err: unknown): boolean {
  return err instanceof FirebaseHostingApiError
    && (err.status === 429 || /RESOURCE_EXHAUSTED|quota reached/i.test(err.body));
}

function normalizePreviewChannel(raw: {
  readonly name?: string;
  readonly url?: string;
  readonly createTime?: string;
  readonly expireTime?: string;
  readonly ttl?: string;
}): FirebasePreviewChannelInfo | null {
  const name = raw.name ?? '';
  if (!name) return null;
  return {
    channelId: name.split('/').pop() ?? name,
    name,
    ...(typeof raw.url === 'string' ? { url: raw.url } : {}),
    ...(typeof raw.createTime === 'string' ? { createTime: raw.createTime } : {}),
    ...(typeof raw.expireTime === 'string' ? { expireTime: raw.expireTime } : {}),
    ...(typeof raw.ttl === 'string' ? { ttl: raw.ttl } : {}),
  };
}

function stalePreviewChannelCandidates(
  channels: readonly FirebasePreviewChannelInfo[],
  currentChannelId: string,
  openPrNumbers: readonly number[] | undefined,
): readonly FirebasePreviewChannelInfo[] {
  const openPrs = new Set(openPrNumbers ?? []);
  return channels
    .flatMap((channel) => {
      if (channel.channelId === currentChannelId || channel.channelId === 'live') return [];
      const match = /^pr-(\d+)$/.exec(channel.channelId);
      if (!match) return [];
      const prNumber = Number(match[1]);
      return openPrs.has(prNumber) ? [] : [{ channel, prNumber }];
    })
    .sort((a, b) => {
      const aTime = a.channel.createTime ?? a.channel.expireTime ?? '';
      const bTime = b.channel.createTime ?? b.channel.expireTime ?? '';
      return aTime.localeCompare(bTime) || a.prNumber - b.prNumber;
    })
    .map((entry) => entry.channel);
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
    if (!res.ok) {
      throw new FirebaseHostingApiError(
        `Firebase Hosting API ${method} ${endpoint} failed (${res.status}): ${text.slice(0, 200)}`,
        res.status,
        text,
      );
    }

    return (text ? JSON.parse(text) : {}) as T;
  }

  async function listPreviewChannels(siteId: string): Promise<readonly FirebasePreviewChannelInfo[]> {
    const site = encodeURIComponent(siteId);
    const channels: FirebasePreviewChannelInfo[] = [];
    let pageToken: string | undefined;

    do {
      const query = pageToken
        ? `?pageSize=100&pageToken=${encodeURIComponent(pageToken)}`
        : '?pageSize=100';

      const page = await apiJson<{
        readonly channels?: readonly {
          readonly name?: string;
          readonly url?: string;
          readonly createTime?: string;
          readonly expireTime?: string;
          readonly ttl?: string;
        }[];
        readonly nextPageToken?: string;
      }>('GET', `/v1beta1/sites/${site}/channels${query}`);

      for (const raw of page.channels ?? []) {
        const normalized = normalizePreviewChannel(raw);
        if (normalized) channels.push(normalized);
      }

      pageToken = page.nextPageToken;
    } while (pageToken);

    return channels;
  }

  async function ensurePreviewChannel(
    siteId: string,
    channelId: string,
    ttlSeconds = FIREBASE_SPARK_QUOTAS.defaultPreviewTtlSeconds,
    options: EnsurePreviewChannelOptions = {},
  ): Promise<EnsurePreviewChannelResult> {
    const site = encodeURIComponent(siteId);
    const chan = encodeURIComponent(channelId);
    const body = { ttl: `${ttlSeconds}s` };
    const createChannel = () =>
      apiJson<{ readonly name: string; readonly url: string }>('POST', `/v1beta1/sites/${site}/channels?channelId=${chan}`, body);

    try {
      const created = await createChannel();
      return { ...created, evictedChannelIds: [] };
    } catch (err) {
      if (!isQuotaExceeded(err)) {
        const existing = await apiJson<{ readonly name: string; readonly url: string }>(
          'PATCH',
          `/v1beta1/sites/${site}/channels/${chan}?updateMask=ttl`,
          body,
        );
        return { ...existing, evictedChannelIds: [] };
      }
    }

    const maxEvictions = Math.max(0, options.maxEvictions ?? 10);
    const evictedChannelIds: string[] = [];
    const candidates = stalePreviewChannelCandidates(
      await listPreviewChannels(siteId),
      channelId,
      options.openPrNumbers,
    );

    for (const candidate of candidates) {
      if (evictedChannelIds.length >= maxEvictions) break;
      await apiJson('DELETE', `/v1beta1/sites/${site}/channels/${encodeURIComponent(candidate.channelId)}`);
      evictedChannelIds.push(candidate.channelId);
      options.onEvict?.(candidate.channelId);

      try {
        const created = await createChannel();
        return { ...created, evictedChannelIds };
      } catch (err) {
        if (!isQuotaExceeded(err)) throw err;
      }
    }

    const evictedSummary = evictedChannelIds.length > 0 ? ` (${evictedChannelIds.join(', ')})` : '';
    throw new Error(
      `Firebase Hosting preview channel quota reached for site "${siteId}" while creating "${channelId}"; ` +
      `evicted ${evictedChannelIds.length} stale preview channel(s)${evictedSummary}. ` +
      'Run preview-cleanup on merged PRs or wait for preview TTL expiry.',
    );
  }

  return {
    listPreviewChannels,
    ensurePreviewChannel,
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
