import { FIREBASE_SPARK_QUOTAS } from './hostingTypes.ts';
import {
  isQuotaExceeded,
  normalizePreviewChannel,
  stalePreviewChannelCandidates,
} from './firebaseRestSupport.ts';
import type {
  EnsurePreviewChannelOptions,
  EnsurePreviewChannelResult,
  FirebasePreviewChannelInfo,
} from './firebaseRestSupport.ts';

/** JSON request helper bound to the configured Firebase Hosting REST base URL/token. */
export type FirebaseApiJson = <T>(method: string, endpoint: string, body?: Record<string, unknown>) => Promise<T>;

interface ChannelPage {
  readonly channels?: readonly {
    readonly name?: string;
    readonly url?: string;
    readonly createTime?: string;
    readonly expireTime?: string;
    readonly ttl?: string;
  }[];
  readonly nextPageToken?: string;
}

/** Creates preview-channel operations bound to a REST JSON helper. */
export function createPreviewChannelOps(apiJson: FirebaseApiJson) {
  async function listPreviewChannels(siteId: string): Promise<readonly FirebasePreviewChannelInfo[]> {
    const site = encodeURIComponent(siteId);
    const channels: FirebasePreviewChannelInfo[] = [];
    let pageToken: string | undefined;

    do {
      const query = pageToken ? `?pageSize=100&pageToken=${encodeURIComponent(pageToken)}` : '?pageSize=100';
      const page = await apiJson<ChannelPage>('GET', `/v1beta1/sites/${site}/channels${query}`);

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
    const candidates = stalePreviewChannelCandidates(await listPreviewChannels(siteId), channelId, options.openPrNumbers);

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

  async function upsertPreviewChannel(
    siteId: string,
    channelId: string,
    ttlSeconds = FIREBASE_SPARK_QUOTAS.defaultPreviewTtlSeconds,
  ): Promise<{ readonly name: string; readonly url: string }> {
    const ensured = await ensurePreviewChannel(siteId, channelId, ttlSeconds);
    return { name: ensured.name, url: ensured.url };
  }

  async function deletePreviewChannel(siteId: string, channelId: string): Promise<void> {
    await apiJson('DELETE', `/v1beta1/sites/${encodeURIComponent(siteId)}/channels/${encodeURIComponent(channelId)}`);
  }

  return { listPreviewChannels, ensurePreviewChannel, upsertPreviewChannel, deletePreviewChannel };
}
