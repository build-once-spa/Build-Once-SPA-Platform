import fs from 'node:fs';
import path from 'node:path';
import { matchesGlobPatterns } from '#rfc/rfcRuleEvaluator.ts';
import { validateManifestFile } from './visualDocsManifest.ts';

/** Required schema for one entry in a `visual-manifest.json` inventory (`RFC-005-LIVING-VISUAL-DOCS`). */
export interface VisualManifestEntry {
  readonly asset: string;
  readonly surface: string;
  readonly route: string;
  readonly viewport: string;
  readonly owner: string;
  readonly capturedAt: string;
  readonly sourceCommit: string;
}

/** Options accepted by `checkLivingVisualDocs`. */
export interface VisualDocsCheckOptions {
  readonly manifestPaths?: readonly string[];
  readonly docGlobs?: readonly string[];
  readonly maxAgeDays?: number;
  readonly now?: Date;
  readonly skipDirs?: ReadonlySet<string>;
}

const DEFAULT_SKIP_DIRS: ReadonlySet<string> = new Set([
  'node_modules',
  '.git',
  'dist',
  'coverage',
]);
const DEFAULT_MANIFEST_PATHS: readonly string[] = ['docs/visual-manifest.json', 'public/previews/visual-manifest.json'];
const DEFAULT_DOC_GLOBS: readonly string[] = ['README.md', 'DEMO.md', 'docs/**/*.md'];
const EXCLUDED_DOC_GLOBS: readonly string[] = [
  'archive/**',
  '**/archive/**',
  'post-mortems/**',
  '**/post-mortems/**',
  'CHANGELOG.md',
  '**/CHANGELOG.md',
];
const FENCE_OPEN_RE = /^\s*(`{3,}|~{3,})/;
const IMAGE_LINK_RE = /!\[[^\]]*\]\(([^)]+)\)/g;
const EXTERNAL_IMAGE_RE = /^(?:https?:|data:|file:)/i;

const collectMarkdownFiles = (dir: string, rootDir: string, skipDirs: ReadonlySet<string>, out: string[]): void => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectMarkdownFiles(full, rootDir, skipDirs, out);
    else if (entry.name.endsWith('.md')) out.push(path.relative(rootDir, full).replace(/\\/g, '/'));
  }
};

const scanDocImages = (rootDir: string, rel: string, hits: string[]): void => {
  const fullPath = path.resolve(rootDir, rel);
  const docDir = path.dirname(fullPath);
  const lines = fs.readFileSync(fullPath, 'utf8').split('\n');
  let fence: { char: string; len: number } | null = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    const fenceMatch = FENCE_OPEN_RE.exec(line);
    if (fence === null && fenceMatch?.[1]) {
      fence = { char: fenceMatch[1][0] ?? '`', len: fenceMatch[1].length };
      continue;
    }
    if (fence !== null) {
      const trimmed = line.trim();
      if (trimmed.startsWith(fence.char.repeat(fence.len)) && new RegExp(`^${fence.char}+\\s*$`).test(trimmed)) fence = null;
      continue;
    }

    for (const match of line.replace(/`[^`]*`/g, '').matchAll(IMAGE_LINK_RE)) {
      const rawTarget = (match[1] ?? '').trim().replace(/^<|>$/g, '').split(/\s+/)[0] ?? '';
      const cleanPath = rawTarget.split('#')[0]?.split('?')[0] ?? '';
      if (!cleanPath || EXTERNAL_IMAGE_RE.test(rawTarget)) continue;
      const resolved = cleanPath.startsWith('/') ? path.join(rootDir, cleanPath.slice(1)) : path.resolve(docDir, cleanPath);
      if (!fs.existsSync(resolved)) {
        hits.push(`${rel}:${i + 1}: broken relative image link "${rawTarget}" does not exist on disk (RFC-005-LIVING-VISUAL-DOCS)`);
      }
    }
  }
};

/** Verifies active markdown image targets exist on disk and validates optional `visual-manifest.json` inventories. */
export const checkLivingVisualDocs = (rootDir: string, options: VisualDocsCheckOptions = {}): string[] => {
  const hits: string[] = [];
  const docGlobs = options.docGlobs ?? DEFAULT_DOC_GLOBS;
  const mdFiles: string[] = [];

  collectMarkdownFiles(rootDir, rootDir, options.skipDirs ?? DEFAULT_SKIP_DIRS, mdFiles);
  for (const rel of mdFiles) {
    if (matchesGlobPatterns(rel, docGlobs, EXCLUDED_DOC_GLOBS)) scanDocImages(rootDir, rel, hits);
  }
  for (const rel of options.manifestPaths ?? DEFAULT_MANIFEST_PATHS) validateManifestFile(rootDir, rel, options, hits);
  return hits;
};
