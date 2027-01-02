import fsp from 'node:fs/promises';
import path from 'node:path';
import type { ArtifactPurityFinding, ArtifactPurityResult } from './types.ts';

const FORBIDDEN_PATH_PATTERNS: readonly { regex: RegExp; label: string }[] = [
  { regex: /(?:^|\/)__tests__(?:\/|$)/, label: '__tests__ directory' },
  { regex: /(?:^|\/)__mocks__(?:\/|$)/, label: '__mocks__ directory' },
  { regex: /(?:^|\/)__fixtures__(?:\/|$)/, label: '__fixtures__ directory' },
  { regex: /\.test\.[^/]+$/i, label: '*.test.* file' },
  { regex: /\.spec\.[^/]+$/i, label: '*.spec.* file' },
  { regex: /(?:^|\/)mockServiceWorker\.js$/i, label: 'mockServiceWorker.js' },
];

const FORBIDDEN_MARKERS: readonly string[] = [
  '@faker-js/faker', 'msw/browser', 'msw/node', 'setupWorker(', 'MockMediaBackend', 'publicDomainStreams',
];

const SCANNABLE_EXTENSIONS = new Set(['.js', '.mjs', '.cjs', '.html', '.json']);

const isAllowed = (text: string, allowPatterns: readonly string[]): boolean =>
  allowPatterns.some((pattern) => pattern.length > 0 && text.includes(pattern));

const walkFiles = async (dir: string, root: string, out: string[]): Promise<void> => {
  const entries = await fsp.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walkFiles(full, root, out);
    else if (entry.isFile()) out.push(path.relative(root, full).split(path.sep).join('/'));
  }
};

/** Scans a built `distDir` for forbidden test/fixture/mock files and mock-package markers. */
export const scanDistArtifactPurity = async (
  distDir: string,
  options: { readonly allowMockPatterns?: readonly string[] } = {},
): Promise<ArtifactPurityResult> => {
  const resolved = path.resolve(distDir);
  const allowPatterns = options.allowMockPatterns ?? [];
  const files: string[] = [];
  await walkFiles(resolved, resolved, files);
  const findings: ArtifactPurityFinding[] = [];

  for (const rel of files) {
    for (const pat of FORBIDDEN_PATH_PATTERNS) {
      if (pat.regex.test(rel) && !isAllowed(rel, allowPatterns)) {
        findings.push({
          file: rel,
          kind: 'forbidden-file',
          detail: `Forbidden ${pat.label} found in release artifact: ${rel}`,
        });
      }
    }

    if (!SCANNABLE_EXTENSIONS.has(path.extname(rel).toLowerCase())) continue;
    const content = await fsp.readFile(path.join(resolved, rel), 'utf8');
    for (const marker of FORBIDDEN_MARKERS) {
      if (content.includes(marker) && !isAllowed(marker, allowPatterns) && !isAllowed(rel, allowPatterns)) {
        findings.push({
          file: rel,
          kind: 'forbidden-package-marker',
          detail: `Forbidden mock marker "${marker}" found in ${rel}`,
        });
      }
    }
  }

  return {
    ok: findings.length === 0,
    distDir: resolved,
    scannedFiles: files.length,
    findings,
  };
};
