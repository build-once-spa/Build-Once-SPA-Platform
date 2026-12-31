import fs from 'node:fs';
import path from 'node:path';
import type { ChangesetFileDiff, ChangesetFinding } from '../changeset/types.ts';

/** Frozen finding code enum for `checkChangesetPresence`. */
export const CHANGESET_CHECK_CODE = /*#__PURE__*/ Object.freeze({
  MISSING_CHANGESET_FILE: 'MISSING_CHANGESET_FILE',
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
}

const EXEMPT_LABELS: ReadonlySet<string> = new Set(['chore:no-ticket', 'chore:no-changeset']);
const PACKAGE_SRC_PATTERN = /^packages\/[^/]+\/src\/.+/;
const TEST_OR_DOC_PATTERN = /(?:\/__tests__\/|\.(?:test|spec)\.[^/]+$|\.(?:md|pdf)$)/i;
const CHANGESET_FILE_PATTERN = /^\.changeset\/[^/]+\.md$/;

const normalizeRepoPath = (filePath: string): string =>
  filePath.replace(/\\/g, '/').replace(/^\.\//, '');

const isRuntimePackageSource = (filePath: string): boolean => {
  const normalized = normalizeRepoPath(filePath);
  return PACKAGE_SRC_PATTERN.test(normalized) && !TEST_OR_DOC_PATTERN.test(normalized);
};

const isChangesetEntryFile = (filePath: string): boolean => {
  const normalized = normalizeRepoPath(filePath);
  return (
    CHANGESET_FILE_PATTERN.test(normalized) &&
    normalized.toLowerCase() !== '.changeset/readme.md'
  );
};

/**
 * Verifies that changes to runtime package source (`packages/*\/src/**`) include a `.changeset/<slug>.md`
 * entry when the repository is configured with Changesets (`.changeset/config.json`).
 */
export const checkChangesetPresence = (
  input: ChangesetPresenceInput,
): readonly ChangesetFinding[] => {
  const configPath = path.join(input.rootDir, '.changeset', 'config.json');
  if (!fs.existsSync(configPath)) return [];

  if (input.headBranch?.startsWith('changeset-release/')) return [];

  if (input.labels?.some((label) => EXEMPT_LABELS.has(label.trim().toLowerCase()))) {
    return [];
  }

  const hasRuntimeSourceChange = input.changedFiles.some((file) =>
    isRuntimePackageSource(file.path),
  );
  if (!hasRuntimeSourceChange) return [];

  const hasChangesetFile = input.changedFiles.some((file) => isChangesetEntryFile(file.path));
  if (hasChangesetFile) return [];

  return [
    {
      code: CHANGESET_CHECK_CODE.MISSING_CHANGESET_FILE,
      severity: 'error',
      message:
        'Runtime package source under packages/*/src/** changed without a changeset entry. Add a .changeset/<slug>.md file (e.g. via `npx changeset`) or apply the `chore:no-changeset` label if no release bump is needed.',
    },
  ];
};
