import { FIREBASE_SPARK_QUOTAS } from './constants.ts';
import type { SparkQuotaEvaluation } from './types.ts';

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

/** Error carrying HTTP status/body for Firebase Hosting REST failures. */
export class FirebaseHostingApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(message: string, status: number, body: string) {
    super(message);
    this.name = 'FirebaseHostingApiError';
    this.status = status;
    this.body = body;
  }
}

/** Returns true when a REST error indicates preview-channel quota exhaustion. */
export const isQuotaExceeded = (err: unknown): boolean => {
  return err instanceof FirebaseHostingApiError
    && (err.status === 429 || /RESOURCE_EXHAUSTED|quota reached/i.test(err.body));
};

/** Normalizes a raw channels API record into a safe channel descriptor. */
export const normalizePreviewChannel = (raw: {
  readonly name?: string;
  readonly url?: string;
  readonly createTime?: string;
  readonly expireTime?: string;
  readonly ttl?: string;
}): FirebasePreviewChannelInfo | null => {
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
};

/** Returns oldest closed-PR `pr-*` channels eligible for quota eviction first. */
export const stalePreviewChannelCandidates = (
  channels: readonly FirebasePreviewChannelInfo[],
  currentChannelId: string,
  openPrNumbers: readonly number[] | undefined,
): readonly FirebasePreviewChannelInfo[] => {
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
};

/** Evaluates a set of static files against verified Firebase Hosting Spark free-tier hard caps. */
export const evaluateFirebaseSparkQuotas = (
  entries: readonly { readonly path: string; readonly sizeBytes: number }[],
): SparkQuotaEvaluation => {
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

  return {
    ok: violations.length === 0,
    totalBytes,
    maxFileBytes,
    violations,
  };
};
