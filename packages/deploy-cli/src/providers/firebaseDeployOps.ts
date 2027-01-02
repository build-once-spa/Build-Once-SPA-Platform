import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { HTTP_METHOD } from '@build-once-spa/contracts/http';
import { evaluateFirebaseSparkQuotas } from './firebaseRestSupport.ts';
import type { HostingFetchLike, StaticUploadFile } from './firebaseRestSupport.ts';
import type { FirebaseApiJson } from './firebasePreviewChannels.ts';
import { DEPLOY_ARTIFACT_PATHS } from './constants.ts';

interface DeployOpsDeps {
  readonly apiJson: FirebaseApiJson;
  readonly token: string | undefined;
  readonly timeoutMs: number;
  readonly fetchImpl: HostingFetchLike;
}

const getField = (obj: unknown, key: string): unknown => {
  if (typeof obj !== 'object' || obj === null) return undefined;
  const hit = Object.entries(obj).find(([k]) => k === key);
  return hit ? hit[1] : undefined;
};

const getStr = (obj: unknown, key: string): string | undefined => {
  const val = getField(obj, key);
  return typeof val === 'string' ? val : undefined;
};

const getStringArray = (obj: unknown, key: string): string[] => {
  const val = getField(obj, key);
  return Array.isArray(val) ? val.filter((item): item is string => typeof item === 'string') : [];
};

/** Creates version/release and rollback operations bound to Firebase REST helpers. */
export const createFirebaseDeployOps = (deps: DeployOpsDeps) => {
  const { apiJson, token, timeoutMs, fetchImpl } = deps;

  const deployStaticFiles = async (
    siteId: string,
    files: readonly StaticUploadFile[],
    opts: { readonly channelId?: string; readonly message?: string } = {},
  ): Promise<{ readonly versionName: string; readonly releaseName: string; readonly uploadedCount: number }> => {
    const prepared = files.map((file) => {
      const raw = typeof file.content === 'string' ? Buffer.from(file.content, 'utf8') : Buffer.from(file.content);
      const gz = gzipSync(raw);
      const hash = createHash('sha256').update(gz).digest('hex');
      const normalizedPath = file.path.startsWith('/') ? file.path : `/${file.path}`;
      return {
        path: normalizedPath,
        sizeBytes: raw.byteLength,
        gz,
        hash,
      };
    });

    const quota = evaluateFirebaseSparkQuotas(prepared);
    if (!quota.ok) throw new Error(`Firebase Spark quota exceeded: ${quota.violations.join('; ')}`);

    const site = encodeURIComponent(siteId);
    const ver = await apiJson(HTTP_METHOD.POST, `/v1beta1/sites/${site}/versions`, {
      config: { rewrites: [{ glob: '**', path: DEPLOY_ARTIFACT_PATHS.INDEX_HTML }] },
    });
    const versionName = getStr(ver, 'name') ?? '';

    const filesMap: Record<string, string> = {};
    for (const item of prepared) filesMap[item.path] = item.hash;
    const pop = await apiJson(HTTP_METHOD.POST, `/v1beta1/${versionName}:populateFiles`, { files: filesMap });

    let uploadedCount = 0;
    const required = new Set(getStringArray(pop, 'uploadRequiredHashes'));
    const uploadUrl = getStr(pop, 'uploadUrl');

    if (uploadUrl && required.size > 0) {
      for (const item of prepared) {
        if (!required.has(item.hash)) continue;
        const headers: Record<string, string> = { 'Content-Type': 'application/octet-stream' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const up = await fetchImpl(`${uploadUrl}/${item.hash}`, {
          method: HTTP_METHOD.POST, headers, body: new Uint8Array(item.gz), signal: AbortSignal.timeout(timeoutMs),
        });
        if (!up.ok) throw new Error(`Upload failed for ${item.path} (${up.status}).`);
        uploadedCount += 1;
      }
    }

    await apiJson(HTTP_METHOD.PATCH, `/v1beta1/${versionName}?update_mask=status`, { status: 'FINALIZED' });
    const releaseBase = opts.channelId
      ? `/v1beta1/sites/${site}/channels/${encodeURIComponent(opts.channelId)}/releases`
      : `/v1beta1/sites/${site}/releases`;
    const rel = await apiJson(
      HTTP_METHOD.POST, `${releaseBase}?versionName=${encodeURIComponent(versionName)}`, opts.message ? { message: opts.message } : {},
    );

    return { versionName, releaseName: getStr(rel, 'name') ?? '', uploadedCount };
  };

  const rollbackToCommitSha = async (
    siteId: string,
    targetShaOrVersion: string,
    channelId = 'live',
  ): Promise<{ readonly versionName: string; readonly releaseName: string }> => {
    const site = encodeURIComponent(siteId);
    const base = channelId === 'live'
      ? `/v1beta1/sites/${site}/releases`
      : `/v1beta1/sites/${site}/channels/${encodeURIComponent(channelId)}/releases`;
    const list = await apiJson(HTTP_METHOD.GET, base);
    const releasesRaw = getField(list, 'releases');
    const releases = Array.isArray(releasesRaw) ? releasesRaw : [];

    let matchedVersionName: string | undefined;
    for (const release of releases) {
      const verName = getStr(getField(release, 'version'), 'name');
      const msg = getStr(release, 'message') ?? '';
      if (verName === targetShaOrVersion || msg.includes(targetShaOrVersion)) {
        matchedVersionName = verName;
        break;
      }
    }
    if (!matchedVersionName) throw new Error(`No Firebase Hosting release found matching "${targetShaOrVersion}" on site "${siteId}".`);

    const rel = await apiJson(
      HTTP_METHOD.POST, `${base}?versionName=${encodeURIComponent(matchedVersionName)}`, { message: `rollback:${targetShaOrVersion}` },
    );
    return { versionName: matchedVersionName, releaseName: getStr(rel, 'name') ?? '' };
  };

  return { deployStaticFiles, rollbackToCommitSha };
};
