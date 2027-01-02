import fs from 'node:fs';
import path from 'node:path';
import { RULE_SEVERITY } from '#config/ruleModeEnums.ts';
import { evaluateMergeQueue } from '#handoff/mergeQueueRules.ts';

/** Options for `checkClickableReferences`. */
export interface ClickableReferenceOptions {
  readonly docPaths?: readonly string[];
  readonly skipDirs?: ReadonlySet<string>;
}

/** Options for `checkExplicitMergeQueueArtifacts`. */
export interface ExplicitMergeQueueOptions {
  readonly artifactPaths?: readonly string[];
}

const DEFAULT_SKIP_DIRS: ReadonlySet<string> = new Set([
  'node_modules',
  '.git',
  'dist',
  'coverage',
]);
const DEFAULT_ROOT_DOCS: readonly string[] = [
  'README.md',
  'CONTRIBUTING.md',
  'DEMO.md',
  '.github/PULL_REQUEST_TEMPLATE.md',
];
const DEFAULT_QUEUE_ARTIFACTS: readonly string[] = ['HANDOFF.md', 'MERGE_QUEUE.md', 'docs/MERGE_QUEUE.md'];
const EXCLUDED_DIRS: ReadonlySet<string> = new Set(['archive', 'post-mortems']);

const FENCE_OPEN_RE = /^\s*(`{3,}|~{3,})/;
const BACKTICK_URL_RE = /`(https?:\/\/[^`\s]+)`/g;
const MARKDOWN_LINK_RE = /\[[^\]]*\]\(([^)]+)\)/g;
const EXTERNAL_SCHEME_RE = /^(?:https?:|mailto:|tel:|data:|file:|conversation:)/i;
const MERGE_QUEUE_MARKER_RE = /^(?:#{1,6}\s+.*\bmerge\s+queue\b|\*\*?merge\s+queue\*\*?\s*:)/im;
const NO_QUEUE_RE = /\bno (?:ordered )?merge queue (?:is )?required\b/i;

const isRegularFile = (fullPath: string): boolean => fs.existsSync(fullPath) && fs.statSync(fullPath).isFile();

const collectMarkdownDocs = (dir: string, rootDir: string, skipDirs: ReadonlySet<string>, out: string[]): void => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name) || EXCLUDED_DIRS.has(entry.name)) continue;

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectMarkdownDocs(full, rootDir, skipDirs, out);
    else if (entry.name.endsWith('.md') && entry.name.toUpperCase() !== 'CHANGELOG.MD') {
      out.push(path.relative(rootDir, full).replace(/\\/g, '/'));
    }
  }
};

const resolveDocTargets = (rootDir: string, options: ClickableReferenceOptions): string[] => {
  if (options.docPaths) return options.docPaths.filter((rel) => isRegularFile(path.resolve(rootDir, rel)));

  const seen = new Set<string>(DEFAULT_ROOT_DOCS.filter((rel) => isRegularFile(path.resolve(rootDir, rel))));
  const docsDir = path.join(rootDir, 'docs');
  if (!fs.existsSync(docsDir) || !fs.statSync(docsDir).isDirectory()) return [...seen];

  const nested: string[] = [];
  collectMarkdownDocs(docsDir, rootDir, options.skipDirs ?? DEFAULT_SKIP_DIRS, nested);
  for (const rel of nested) seen.add(rel);
  return [...seen];
};

const safeDecodeTarget = (raw: string): string => {
  try {
    return decodeURIComponent(raw);
  } catch {
    // Malformed percent-encoding should still be checked verbatim on disk.
    return raw;
  }
};

const scanDocLine = (rootDir: string, docFullPath: string, rel: string, line: string, lineNo: number, hits: string[]): void => {
  for (const match of line.matchAll(BACKTICK_URL_RE)) {
    hits.push(`${rel}:${lineNo}: backtick-wrapped raw URL "${match[1]}" should be a clickable Markdown link [label](url) (RFC-004-CLICKABLE-REFERENCE-HYGIENE)`);
  }

  const withoutInlineCode = line.replace(/`[^`]*`/g, '');
  const docDir = path.dirname(docFullPath);

  for (const match of withoutInlineCode.matchAll(MARKDOWN_LINK_RE)) {
    const idx = match.index ?? 0;
    if (idx > 0 && withoutInlineCode[idx - 1] === '!') continue;

    const rawTarget = (match[1] ?? '').trim().replace(/^<|>$/g, '').split(/\s+/)[0] ?? '';
    const cleanPath = rawTarget.split('#')[0]?.split('?')[0] ?? '';
    if (!cleanPath || EXTERNAL_SCHEME_RE.test(rawTarget)) continue;

    const decoded = safeDecodeTarget(cleanPath);
    const targetFull = decoded.startsWith('/') ? path.join(rootDir, decoded.slice(1)) : path.resolve(docDir, decoded);
    if (!fs.existsSync(targetFull)) {
      hits.push(`${rel}:${lineNo}: broken relative file link "${rawTarget}" does not exist on disk (RFC-004-CLICKABLE-REFERENCE-HYGIENE)`);
    }
  }
};

/** Scans active docs and PR templates for backtick-wrapped raw URLs and broken relative file links. */
export const checkClickableReferences = (rootDir: string, options: ClickableReferenceOptions = {}): string[] => {
  const hits: string[] = [];

  for (const rel of resolveDocTargets(rootDir, options)) {
    const fullPath = path.resolve(rootDir, rel);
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

      scanDocLine(rootDir, fullPath, rel, line, i + 1, hits);
    }
  }

  return hits;
};

/** Validates existing merge-queue/handoff artifacts have concrete numbered linked queues or explicit exemptions. */
export const checkExplicitMergeQueueArtifacts = (rootDir: string, options: ExplicitMergeQueueOptions = {}): string[] => {
  const hits: string[] = [];

  for (const rawRel of options.artifactPaths ?? DEFAULT_QUEUE_ARTIFACTS) {
    const fullPath = path.resolve(rootDir, rawRel);
    if (!isRegularFile(fullPath)) continue;

    const rel = path.relative(rootDir, fullPath).replace(/\\/g, '/') || rawRel;
    const content = fs.readFileSync(fullPath, 'utf8');
    if (!/merge[-_]?queue/i.test(path.basename(rel)) && !MERGE_QUEUE_MARKER_RE.test(content) && !NO_QUEUE_RE.test(content)) continue;

    const markerIdx = content.split('\n').findIndex((line) => MERGE_QUEUE_MARKER_RE.test(line));
    const lineNo = markerIdx >= 0 ? markerIdx + 1 : 1;

    for (const finding of evaluateMergeQueue(content).findings) {
      if (finding.severity === RULE_SEVERITY.ERROR) {
        hits.push(`${rel}:${lineNo}: ${finding.message} (RFC-004-EXPLICIT-INSTRUCTIONS-AND-MERGE-QUEUES)`);
      }
    }
  }

  return hits;
};
