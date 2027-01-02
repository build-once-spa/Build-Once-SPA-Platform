import { HTTP_METHOD } from '@build-once-spa/contracts/http';
import { FIREBASE_SPARK_QUOTAS } from './constants.ts';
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
export type FirebaseApiJson = (method: string, endpoint: string, body?: Record<string, unknown>) => Promise<unknown>;

const getField = (obj: unknown, key: string): unknown => {
  if (typeof obj !== 'object' || obj === null) return undefined;
  const hit = Object.entries(obj).find(([k]) => k === key);
  return hit ? hit[1] : undefined;
};

const getStr = (obj: unknown, key: string): string | undefined => {
  const val = getField(obj, key);
  return typeof val === 'string' ? val : undefined;
};

const parseChannelRef = (raw: unknown): { readonly name: string; readonly url: string } => {
  return { name: getStr(raw, 'name') ?? '', url: getStr(raw, 'url') ?? '' };
};

/** Creates preview-channel operations bound to a REST JSON helper. */
export const createPreviewChannelOps = (apiJson: FirebaseApiJson) => {
  const listPreviewChannels = async (siteId: string): Promise<readonly FirebasePreviewChannelInfo[]> => {
    const site = encodeURIComponent(siteId);
    const channels: FirebasePreviewChannelInfo[] = [];
    let pageToken: string | undefined;

    do {
      const query = pageToken ? `?pageSize=100&pageToken=${encodeURIComponent(pageToken)}` : '?pageSize=100';
      const page = await apiJson(HTTP_METHOD.GET, `/v1beta1/sites/${site}/channels${query}`);
      const rawList = getField(page, 'channels');

      if (Array.isArray(rawList)) {
        for (const raw of rawList) {
          const name = getStr(raw, 'name');
          const url = getStr(raw, 'url');
          const createTime = getStr(raw, 'createTime');
          const expireTime = getStr(raw, 'expireTime');
          const ttl = getStr(raw, 'ttl');

          const normalized = normalizePreviewChannel({
            ...(name !== undefined ? { name } : {}),
            ...(url !== undefined ? { url } : {}),
            ...(createTime !== undefined ? { createTime } : {}),
            ...(expireTime !== undefined ? { expireTime } : {}),
            ...(ttl !== undefined ? { ttl } : {}),
          });
          if (normalized) channels.push(normalized);
        }
      }

      pageToken = getStr(page, 'nextPageToken');
    } while (pageToken);

    return channels;
  };

  const ensurePreviewChannel = async (
    siteId: string,
    channelId: string,
    ttlSeconds = FIREBASE_SPARK_QUOTAS.defaultPreviewTtlSeconds,
    options: EnsurePreviewChannelOptions = {},
  ): Promise<EnsurePreviewChannelResult> => {
    const site = encodeURIComponent(siteId);
    const chan = encodeURIComponent(channelId);
    const body = { ttl: `${ttlSeconds}s` };
    const createChannel = async () =>
      parseChannelRef(await apiJson(HTTP_METHOD.POST, `/v1beta1/sites/${site}/channels?channelId=${chan}`, body));

    try {
      const created = await createChannel();
      return { ...created, evictedChannelIds: [] };
    } catch (err) {
      if (!isQuotaExceeded(err)) {
        const existing = parseChannelRef(
          await apiJson(HTTP_METHOD.PATCH, `/v1beta1/sites/${site}/channels/${chan}?updateMask=ttl`, body),
        );
        return { ...existing, evictedChannelIds: [] };
      }
    }

    const maxEvictions = Math.max(0, options.maxEvictions ?? 10);
    const evictedChannelIds: string[] = [];
    const candidates = stalePreviewChannelCandidates(await listPreviewChannels(siteId), channelId, options.openPrNumbers);

    for (const candidate of candidates) {
      if (evictedChannelIds.length >= maxEvictions) break;
      await apiJson(HTTP_METHOD.DELETE, `/v1beta1/sites/${site}/channels/${encodeURIComponent(candidate.channelId)}`);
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
  };

  const upsertPreviewChannel = async (
    siteId: string,
    channelId: string,
    ttlSeconds = FIREBASE_SPARK_QUOTAS.defaultPreviewTtlSeconds,
  ): Promise<{ readonly name: string; readonly url: string }> => {
    const ensured = await ensurePreviewChannel(siteId, channelId, ttlSeconds);
    return { name: ensured.name, url: ensured.url };
  };

  const deletePreviewChannel = async (siteId: string, channelId: string): Promise<void> => {
    await apiJson(HTTP_METHOD.DELETE, `/v1beta1/sites/${encodeURIComponent(siteId)}/channels/${encodeURIComponent(channelId)}`);
  };

  return {
    listPreviewChannels,
    ensurePreviewChannel,
    upsertPreviewChannel,
    deletePreviewChannel,
  };
};
