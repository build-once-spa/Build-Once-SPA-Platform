import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { evaluateFirebaseSparkQuotas } from './firebaseRestSupport.ts';
import type { HostingFetchLike, StaticUploadFile } from './firebaseRestSupport.ts';
import type { FirebaseApiJson } from './firebasePreviewChannels.ts';

interface DeployOpsDeps {
  readonly apiJson: FirebaseApiJson;
  readonly token: string | undefined;
  readonly timeoutMs: number;
  readonly fetchImpl: HostingFetchLike;
}

/** Creates version/release and rollback operations bound to Firebase REST helpers. */
export function createFirebaseDeployOps(deps: DeployOpsDeps) {
  const { apiJson, token, timeoutMs, fetchImpl } = deps;

  async function deployStaticFiles(
    siteId: string,
    files: readonly StaticUploadFile[],
    opts: { readonly channelId?: string; readonly message?: string } = {},
  ): Promise<{ readonly versionName: string; readonly releaseName: string; readonly uploadedCount: number }> {
    const prepared = files.map((file) => {
      const raw = typeof file.content === 'string' ? Buffer.from(file.content, 'utf8') : Buffer.from(file.content);
      const gz = gzipSync(raw);
      const hash = createHash('sha256').update(gz).digest('hex');
      const normalizedPath = file.path.startsWith('/') ? file.path : `/${file.path}`;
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
        const up = await fetchImpl(`${pop.uploadUrl}/${item.hash}`, {
          method: 'POST', headers, body: new Uint8Array(item.gz), signal: AbortSignal.timeout(timeoutMs),
        });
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
  }

  async function rollbackToCommitSha(
    siteId: string,
    targetShaOrVersion: string,
    channelId = 'live',
  ): Promise<{ readonly versionName: string; readonly releaseName: string }> {
    const site = encodeURIComponent(siteId);
    const base = channelId === 'live'
      ? `/v1beta1/sites/${site}/releases`
      : `/v1beta1/sites/${site}/channels/${encodeURIComponent(channelId)}/releases`;
    const list = await apiJson<{
      readonly releases?: ReadonlyArray<{ readonly message?: string; readonly version?: { readonly name?: string } }>;
    }>('GET', base);

    const match = (list.releases ?? []).find(
      (release) => release.version?.name === targetShaOrVersion || (release.message ?? '').includes(targetShaOrVersion),
    );
    const versionName = match?.version?.name;
    if (!versionName) throw new Error(`No Firebase Hosting release found matching "${targetShaOrVersion}" on site "${siteId}".`);

    const rel = await apiJson<{ readonly name: string }>(
      'POST', `${base}?versionName=${encodeURIComponent(versionName)}`, { message: `rollback:${targetShaOrVersion}` },
    );
    return { versionName, releaseName: rel.name };
  }

  return { deployStaticFiles, rollbackToCommitSha };
}
