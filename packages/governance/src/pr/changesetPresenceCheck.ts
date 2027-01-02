import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type { ChangesetFileDiff, ChangesetFinding } from '../changeset/types.ts';

/** Frozen finding code enum for `checkChangesetPresence`. */
export const CHANGESET_CHECK_CODE = /*#__PURE__*/ Object.freeze({
  MISSING_CHANGESET_FILE: 'MISSING_CHANGESET_FILE',
  UNCOVERED_PUBLISHABLE_PACKAGE: 'UNCOVERED_PUBLISHABLE_PACKAGE',
} as const);

/** Union of finding codes emitted by `checkChangesetPresence`. */
export type ChangesetCheckCode = (typeof CHANGESET_CHECK_CODE)[keyof typeof CHANGESET_CHECK_CODE];

const VALID_CHANGESET_CHECK_CODES: ReadonlySet<string> = new Set(Object.values(CHANGESET_CHECK_CODE));

/** Runtime type guard for `ChangesetCheckCode`. */
export const isChangesetCheckCode = (value: unknown): value is ChangesetCheckCode =>
  typeof value === 'string' && VALID_CHANGESET_CHECK_CODES.has(value);

/** Input payload for `checkChangesetPresence`. */
export interface ChangesetPresenceInput {
  readonly rootDir: string;
  readonly changedFiles: readonly ChangesetFileDiff[];
  readonly labels?: readonly string[];
  readonly headBranch?: string;
  readonly body?: string;
}

const EXEMPT_LABELS: ReadonlySet<string> = new Set(['chore:no-ticket', 'chore:no-changeset']);
const NO_RELEASE_OPT_OUT_PATTERN = /^\s*no\s+release\s*:\s*\S.*$/im;
const PACKAGE_SRC_PATTERN = /^packages\/([^/]+)\/src\/.+/;
const TEST_OR_DOC_PATTERN = /(?:\/__tests__\/|\.(?:test|spec)\.[^/]+$|\.(?:md|pdf)$)/i;
const CHANGESET_FILE_PATTERN = /^\.changeset\/[^/]+\.md$/;
const FRONTMATTER_BLOCK_PATTERN = /^\s*---\n([\s\S]*?)\n---(?:\n|$)/;
const FRONTMATTER_ENTRY_PATTERN = /^['"]?([^'":\s]+)['"]?\s*:\s*\S+/;

const normalizeRepoPath = (filePath: string): string => filePath.replace(/\\/g, '/').replace(/^\.\//, '');
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const extractPackageDir = (filePath: string): string | null => {
  const normalized = normalizeRepoPath(filePath);
  if (TEST_OR_DOC_PATTERN.test(normalized)) return null;
  return PACKAGE_SRC_PATTERN.exec(normalized)?.[1] ?? null;
};

const isChangesetEntryFile = (filePath: string): boolean => {
  const normalized = normalizeRepoPath(filePath);
  return CHANGESET_FILE_PATTERN.test(normalized) && normalized.toLowerCase() !== '.changeset/readme.md';
};

const readPackageManifest = (rootDir: string, packageDir: string): { isPrivate: boolean; name: string | null } | null => {
  const manifestPath = path.join(rootDir, 'packages', packageDir, PACKAGE_MANIFEST_FILENAME);
  if (!fs.existsSync(manifestPath)) return null;
  try {
    const raw: unknown = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (!isRecord(raw)) return null;
    const rawName = raw['name'];
    return {
      isPrivate: raw['private'] === true,
      name: typeof rawName === 'string' && rawName.trim().length > 0 ? rawName.trim() : null,
    };
  } catch {
    return null;
  }
};

const extractContentFromPatch = (patch: string): string => {
  const lines = patch.replace(/\r\n/g, '\n').split('\n');
  if (!lines.some((l) => l.startsWith('@@ ') || l.startsWith('+++ ') || l.startsWith('--- '))) return patch;
  return lines
    .filter((l) => !/^(?:diff |index |--- |\+\+\+ |@@ |-|\\)/.test(l))
    .map((l) => (l.startsWith('+') || l.startsWith(' ') ? l.slice(1) : l))
    .join('\n');
};

const parseFrontmatterPackages = (content: string, coveredPackages: Set<string>): void => {
  const block = FRONTMATTER_BLOCK_PATTERN.exec(content.replace(/\r\n/g, '\n'))?.[1];
  if (!block) return;
  for (const rawLine of block.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const pkg = FRONTMATTER_ENTRY_PATTERN.exec(line)?.[1];
    if (pkg) coveredPackages.add(pkg);
  }
};

const collectModifiedPackages = (rootDir: string, changedFiles: readonly ChangesetFileDiff[]) => {
  let hasNonPrivateRuntimeChange = false;
  const publishablePackages = new Set<string>();
  const checkedDirs = new Set<string>();

  for (const file of changedFiles) {
    const packageDir = extractPackageDir(file.path);
    if (!packageDir || checkedDirs.has(packageDir)) continue;
    checkedDirs.add(packageDir);

    const manifest = readPackageManifest(rootDir, packageDir);
    if (manifest === null || !manifest.isPrivate) hasNonPrivateRuntimeChange = true;
    if (manifest && !manifest.isPrivate && manifest.name) publishablePackages.add(manifest.name);
  }
  return { hasNonPrivateRuntimeChange, publishablePackages };
};

/**
 * Verifies that changes to runtime package source (`packages/*\/src/**`) include a `.changeset/<slug>.md`
 * entry covering every modified non-private publishable package when Changesets is configured.
 */
export const checkChangesetPresence = (input: ChangesetPresenceInput): readonly ChangesetFinding[] => {
  if (!fs.existsSync(path.join(input.rootDir, '.changeset', 'config.json'))) return [];
  if (input.headBranch?.startsWith('changeset-release/')) return [];
  if (input.labels?.some((label) => EXEMPT_LABELS.has(label.trim().toLowerCase()))) return [];
  if (input.body && NO_RELEASE_OPT_OUT_PATTERN.test(input.body)) return [];

  const { hasNonPrivateRuntimeChange, publishablePackages } = collectModifiedPackages(
    input.rootDir,
    input.changedFiles,
  );
  if (!hasNonPrivateRuntimeChange) return [];

  const changesetFiles = input.changedFiles.filter((file) => isChangesetEntryFile(file.path));
  if (changesetFiles.length === 0) {
    return [{
      code: CHANGESET_CHECK_CODE.MISSING_CHANGESET_FILE,
      severity: 'error',
      message: 'Runtime package source under packages/*/src/** changed without a changeset entry. Add a .changeset/<slug>.md file (e.g. via `npx changeset`), apply `chore:no-changeset`, or add `No release: <reason>` to the PR body.',
    }];
  }
  if (publishablePackages.size === 0) return [];

  const coveredPackages = new Set<string>();
  for (const csFile of changesetFiles) {
    const diskPath = path.join(input.rootDir, normalizeRepoPath(csFile.path));
    const content = fs.existsSync(diskPath)
      ? fs.readFileSync(diskPath, 'utf8')
      : csFile.patch ? extractContentFromPatch(csFile.patch) : null;
    if (content) parseFrontmatterPackages(content, coveredPackages);
  }

  const uncovered = [...publishablePackages].filter((p) => !coveredPackages.has(p)).sort();
  if (uncovered.length === 0) return [];

  return [{
    code: CHANGESET_CHECK_CODE.UNCOVERED_PUBLISHABLE_PACKAGE,
    severity: 'error',
    message: `Modified publishable package(s) missing from .changeset/<slug>.md frontmatter: ${uncovered.join(', ')}. Add each package to a .changeset/<slug>.md entry or include \`No release: <reason>\` in the PR body.`,
  }];
};
