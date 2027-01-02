import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
/**
 * Default glob patterns for contended singleton files that frequently cause
 * parallel-branch merge conflicts when edited concurrently by multiple agents.
 */
export const DEFAULT_CONTENDED_SINGLETONS: readonly string[] = Object.freeze([
  'rules/rfc-manifest.json',
  'CHANGELOG.md',
  'hooks/hooks.json',
  '**/registry.ts',
  '**/sbcTags.ts',
  PACKAGE_MANIFEST_FILENAME,
]);

/** Changed file list for a single candidate branch. */
export interface BranchDiffFiles {
  readonly branch: string;
  readonly files: readonly string[];
}

/** Exact colliding contended-singleton file and the branches that touch it. */
export interface ContendedSingletonOverlap {
  readonly file: string;
  readonly branches: readonly string[];
}

const normalizeRepoPath = (filePath: string): string =>
  filePath.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');

const compileGlobPattern = (pattern: string): RegExp => {
  const normalized = normalizeRepoPath(pattern);
  let regex = '^';
  let i = 0;

  while (i < normalized.length) {
    if (normalized.startsWith('**/', i)) {
      regex += '(?:.+/)?';
      i += 3;
    } else if (normalized.startsWith('**', i)) {
      regex += '.*';
      i += 2;
    } else if (normalized[i] === '*') {
      regex += '[^/]*';
      i += 1;
    } else if (normalized[i] === '?') {
      regex += '[^/]';
      i += 1;
    } else {
      regex += (normalized[i] ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      i += 1;
    }
  }

  regex += '$';
  return new RegExp(regex);
};

/** Returns true when `filePath` matches any contended-singleton glob pattern. */
export const isContendedSingletonFile = (
  filePath: string,
  patterns: readonly string[] = DEFAULT_CONTENDED_SINGLETONS,
): boolean => {
  const normalized = normalizeRepoPath(filePath);
  if (!normalized) return false;
  return patterns.some((pattern) => compileGlobPattern(pattern).test(normalized));
};

/**
 * Detects exact `(file, branches[])` overlaps where two or more branches
 * modify the same contended singleton file.
 */
export const detectContendedSingletonOverlaps = (
  branchDiffs: readonly BranchDiffFiles[],
  patterns: readonly string[] = DEFAULT_CONTENDED_SINGLETONS,
): readonly ContendedSingletonOverlap[] => {
  const compiled = patterns.map(compileGlobPattern);
  const branchesByFile = new Map<string, Set<string>>();

  for (const diff of branchDiffs) {
    const seenInBranch = new Set<string>();
    for (const rawFile of diff.files) {
      const normalized = normalizeRepoPath(rawFile);
      if (!normalized || seenInBranch.has(normalized)) continue;
      seenInBranch.add(normalized);
      if (!compiled.some((re) => re.test(normalized))) continue;

      let branches = branchesByFile.get(normalized);
      if (!branches) {
        branches = new Set<string>();
        branchesByFile.set(normalized, branches);
      }
      branches.add(diff.branch);
    }
  }

  const overlaps: ContendedSingletonOverlap[] = [];
  for (const [file, branches] of branchesByFile.entries()) {
    if (branches.size < 2) continue;
    overlaps.push({
      file,
      branches: [...branches].sort(),
    });
  }

  return overlaps.sort((a, b) => a.file.localeCompare(b.file));
};
