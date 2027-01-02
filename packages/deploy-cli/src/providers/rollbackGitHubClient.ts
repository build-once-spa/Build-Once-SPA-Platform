import { CONTENT_TYPE } from '@build-once-spa/contracts/http';
import type { HostingFetchLike } from './firebaseRestClient.ts';
import type { AutoRevertPrResult } from './rollbackOrchestrator.ts';

const SHA_PATTERN = /\b(?:sha|commit)[^0-9a-f]{1,8}([0-9a-f]{7,40})\b|`([0-9a-f]{7,40})`/gi;

export const getObjField = (obj: unknown, key: string): unknown => {
  if (typeof obj !== 'object' || obj === null) return undefined;
  const hit = Object.entries(obj).find(([k]) => k === key);
  return hit ? hit[1] : undefined;
};

export const getStrField = (obj: unknown, key: string): string | undefined => {
  const val = getObjField(obj, key);
  return typeof val === 'string' ? val : undefined;
};

export const getNumField = (obj: unknown, key: string): number | undefined => {
  const val = getObjField(obj, key);
  return typeof val === 'number' ? val : undefined;
};

export const extractVerifiedSha = (text: string, failedSha?: string): string | null => {
  const failedLower = failedSha?.trim().toLowerCase();
  for (const match of text.matchAll(SHA_PATTERN)) {
    const candidate = (match[1] ?? match[2] ?? '').toLowerCase();
    if (!candidate) continue;
    if (failedLower && (failedLower.startsWith(candidate) || candidate.startsWith(failedLower))) continue;
    return candidate;
  }
  return null;
};

export const ghRequest = async (
  fetchImpl: HostingFetchLike,
  url: string,
  method: string,
  token?: string,
  body?: Record<string, unknown>,
): Promise<{ readonly ok: boolean; readonly status: number; readonly data?: unknown }> => {
  const headers: Record<string, string> = {
    Accept: CONTENT_TYPE.GITHUB_JSON,
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (body) headers['Content-Type'] = CONTENT_TYPE.JSON;

  const res = await fetchImpl(url, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  if (!res.ok) return { ok: false, status: res.status };

  const data: unknown = text ? JSON.parse(text) : {};
  return { ok: true, status: res.status, data };
};

export const failOrPermission = (status: number, action: string): AutoRevertPrResult => {
  if (status === 401 || status === 403) {
    return {
      ok: false,
      skippedPermission: true,
      status,
      reason: `Insufficient token scope to ${action}.`,
    };
  }
  if (status === 404 && action.startsWith('create branch')) {
    return {
      ok: false,
      status,
      reason: `Failed to ${action} (404). Ensure the workflow grants contents: write or SYNC_TOKEN has repo write access.`,
    };
  }
  return { ok: false, status, reason: `Failed to ${action} (${status}).` };
};

export const buildRevertPrBody = (failedSha: string, reason: string, issues: readonly string[]): string => {
  const refs = issues.length > 0 ? `\n\nRelated issues: ${issues.map((id) => `#${id.replace(/^#/, '')}`).join(', ')}` : '';
  return [
    '## What Changed & Why It Matters',
    `Automated unmerged revert PR restoring the parent tree of \`${failedSha}\` after post-deploy verification failed (${reason}).${refs}`,
    '',
    '## Operational Readiness Checklist',
    '- [x] Automated rollback/revert path prepared (human review and merge required — Zone 1 gate)',
    '- [ ] Post-revert CI and live-origin regression verified after merge',
    '- [ ] Root cause documented before re-shipping the reverted change',
  ].join('\n');
};
