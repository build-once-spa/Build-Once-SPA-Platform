import fs from 'node:fs/promises';
import path from 'node:path';
import type { BundleManifestLike } from './types.ts';

const FORBIDDEN_DIST_FILE_RE = /(?:^|\/)(?:__tests__|__mocks__|__fixtures__)(?:\/|$)|\.(?:test|spec|stories)\.[^/]+$|(?:^|\/)mockServiceWorker\.js$/i;
const FORBIDDEN_MODULE_PKG_RE = /(?:^|\/)node_modules\/(?:msw|@faker-js\/faker|vitest|jest)(?:\/|$)|^node:test$/i;

const walkDistFiles = async (dir: string, root: string, out: string[]): Promise<void> => {
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await walkDistFiles(full, root, out);
    } else if (entry.isFile()) {
      out.push(path.relative(root, full).split('\\').join('/'));
    }
  }
};

/** Scans emitted `dist/` files and `bundle-manifest.json` chunks for forbidden test/mock artifacts. */
export const scanDistPurityViolations = async (
  distPath: string,
  manifest: BundleManifestLike | null,
): Promise<string[]> => {
  const issues: string[] = [];
  const emittedFiles: string[] = [];
  await walkDistFiles(distPath, distPath, emittedFiles);

  for (const rel of emittedFiles) {
    if (FORBIDDEN_DIST_FILE_RE.test(rel)) {
      issues.push(`Forbidden test/mock artifact emitted in dist/: "${rel}" (RFC-001-NO-TEST-OR-MOCK-IN-PROD-BUNDLE).`);
    }
  }

  for (const chunk of manifest?.chunks ?? []) {
    if (FORBIDDEN_DIST_FILE_RE.test(chunk.fileName)) {
      issues.push(`Forbidden test/mock chunk "${chunk.fileName}" listed in bundle-manifest.json (RFC-001-NO-TEST-OR-MOCK-IN-PROD-BUNDLE).`);
    }
    for (const modId of chunk.moduleIds ?? []) {
      const normalized = modId.split('\\').join('/');
      if (FORBIDDEN_DIST_FILE_RE.test(normalized) || FORBIDDEN_MODULE_PKG_RE.test(normalized)) {
        issues.push(`Forbidden test/mock module "${normalized}" bundled into "${chunk.fileName}" (RFC-001-NO-TEST-OR-MOCK-IN-PROD-BUNDLE).`);
      }
    }
  }

  return issues;
};
