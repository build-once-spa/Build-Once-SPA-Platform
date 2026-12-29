import fs from 'node:fs/promises';
import path from 'node:path';

const IGNORED_SUBDIRS = new Set(['assets', 'node_modules']);

/** Input context for generating Firebase Hosting `firebase.json` and optional `.firebaserc` artifacts. */
export interface FirebaseHostingArtifactInput {
  readonly distDir: string;
  readonly basePath: string;
  readonly indexFile: string;
  readonly siteId?: string;
  readonly projectId?: string;
}

const discoverNestedSpaSubpaths = async (distDir: string, indexFile: string): Promise<readonly string[]> => {
  const entries = await fs.readdir(distDir, { withFileTypes: true });
  const subpaths: string[] = [];

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith('.') || IGNORED_SUBDIRS.has(entry.name)) {
      continue;
    }

    try {
      await fs.access(path.join(distDir, entry.name, indexFile));
      subpaths.push(entry.name);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err ? err.code : undefined;
      if (code === 'ENOENT' || code === 'ENOTDIR') {
        continue;
      }
      throw err;
    }
  }

  return subpaths.sort();
};

/**
 * Emits `firebase.json` (with ordered nested-subpath SPA rewrites and cache headers) and, when both
 * `projectId` and `siteId` are supplied, a `.firebaserc` target binding so multi-site deploys work
 * cleanly with `firebase deploy --only hosting:<siteId>` and preview channels.
 */
export const writeFirebaseHostingArtifacts = async (
  input: FirebaseHostingArtifactInput,
): Promise<readonly string[]> => {
  const destination = input.basePath === '/' ? `/${input.indexFile}` : `${input.basePath}/${input.indexFile}`;
  const nestedSubpaths = await discoverNestedSpaSubpaths(input.distDir, input.indexFile);
  const rewrites = [
    ...nestedSubpaths.map((sub) => ({ source: `/${sub}/**`, destination: `/${sub}/${input.indexFile}` })),
    { source: '**', destination },
  ];

  const headers = [
    { source: '/assets/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    { source: '/{index.html,version.json}', headers: [{ key: 'Cache-Control', value: 'public, max-age=300, must-revalidate' }] },
    ...nestedSubpaths.map((sub) => ({
      source: `/${sub}/{index.html,version.json}`,
      headers: [{ key: 'Cache-Control', value: 'public, max-age=300, must-revalidate' }],
    })),
  ];

  const siteId = input.siteId?.trim();
  const projectId = input.projectId?.trim();
  const hosting: Record<string, unknown> = {
    ...(siteId && projectId ? { target: siteId } : siteId ? { site: siteId } : {}),
    public: '.',
    ignore: ['firebase.json', '**/.*', '**/node_modules/**'],
    rewrites,
    headers,
  };

  await fs.writeFile(path.join(input.distDir, 'firebase.json'), `${JSON.stringify({ hosting }, null, 2)}\n`, 'utf8');
  if (!siteId || !projectId) return ['firebase.json'];

  const firebaserc = {
    projects: { default: projectId },
    targets: { [projectId]: { hosting: { [siteId]: [siteId] } } },
  };
  await fs.writeFile(path.join(input.distDir, '.firebaserc'), `${JSON.stringify(firebaserc, null, 2)}\n`, 'utf8');
  return ['firebase.json', '.firebaserc'];
};
