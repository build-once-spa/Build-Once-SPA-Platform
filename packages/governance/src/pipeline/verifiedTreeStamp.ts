import fs from 'node:fs';
import path from 'node:path';
import type { VcsKind, VcsPort } from '../vcs/types.ts';
import type { VerifiedTreeCheckResult, VerifiedTreeStamp } from './types.ts';

/** Relative path to the deterministic verification stamp file. */
export const VERIFIED_TREE_STAMP_REL_PATH = '.build-once/verified-tree.json';

const VALID_VCS_KINDS: readonly VcsKind[] = ['git', 'jj', 'hg', 'memory'];

const isVcsKind = (val: unknown): val is VcsKind =>
  typeof val === 'string' && VALID_VCS_KINDS.some((k) => k === val);

const isStringArray = (val: unknown): val is readonly string[] =>
  Array.isArray(val) && val.every((item) => typeof item === 'string');

const parseVerifiedTreeStamp = (val: unknown): VerifiedTreeStamp | null => {
  if (typeof val !== 'object' || val === null || Array.isArray(val)) return null;
  const fields = new Map(Object.entries(val));

  const schemaVersion = fields.get('schemaVersion');
  const treeSha = fields.get('treeSha');
  const headSha = fields.get('headSha');
  const vcsKind = fields.get('vcsKind');

  const pipelineHash = fields.get('pipelineHash');
  const verifiedAt = fields.get('verifiedAt');
  const passedSteps = fields.get('passedSteps');

  if (
    schemaVersion !== '1.0' ||
    typeof treeSha !== 'string' ||
    (headSha !== null && typeof headSha !== 'string') ||
    !isVcsKind(vcsKind) ||
    typeof pipelineHash !== 'string' ||
    typeof verifiedAt !== 'string' ||
    !isStringArray(passedSteps)
  ) {
    return null;
  }

  return {
    schemaVersion,
    treeSha,
    headSha,
    vcsKind,
    pipelineHash,
    verifiedAt,
    passedSteps,
  };
};

/** Writes `.build-once/verified-tree.json` deterministically and returns its absolute path. */
export const writeVerifiedTreeStamp = (rootDir: string, stamp: VerifiedTreeStamp): string => {
  const stampPath = path.join(rootDir, VERIFIED_TREE_STAMP_REL_PATH);
  fs.mkdirSync(path.dirname(stampPath), { recursive: true });
  fs.writeFileSync(stampPath, `${JSON.stringify(stamp, null, 2)}\n`, 'utf8');
  return stampPath;
};

/** Reads and validates `.build-once/verified-tree.json`, returning `null` when missing or invalid. */
export const readVerifiedTreeStamp = (rootDir: string): VerifiedTreeStamp | null => {
  const stampPath = path.join(rootDir, VERIFIED_TREE_STAMP_REL_PATH);
  if (!fs.existsSync(stampPath)) return null;
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(stampPath, 'utf8'));
    return parseVerifiedTreeStamp(parsed);
  } catch {
    return null;
  }
};

/** Verifies `.build-once/verified-tree.json` against the current VCS tree digest and expected `pipelineHash`. */
export const verifyTreeStamp = (
  rootDir: string,
  vcs: VcsPort,
  expectedPipelineHash: string,
): VerifiedTreeCheckResult => {
  const stampPath = path.join(rootDir, VERIFIED_TREE_STAMP_REL_PATH);
  const stamp = readVerifiedTreeStamp(rootDir);
  if (!stamp) return {
    ok: false,
    stampPath,
    reason: 'missing or invalid verified-tree stamp',
    stamp: null,
  };

  if (!vcs.isWorkingTreeClean(rootDir)) {
    return {
      ok: false,
      stampPath,
      reason: 'working tree is dirty',
      stamp,
    };
  }

  const currentTree = vcs.resolveTreeSha(rootDir);
  if (!currentTree || stamp.treeSha !== currentTree) {
    return {
      ok: false,
      stampPath,
      reason: 'treeSha mismatch against current VCS tree',
      stamp,
    };
  }

  if (stamp.pipelineHash !== expectedPipelineHash) {
    return {
      ok: false,
      stampPath,
      reason: 'pipelineHash mismatch against current PipelineSpec',
      stamp,
    };
  }

  return {
    ok: true,
    stampPath,
    reason: 'verified tree stamp matches current tree and pipeline',
    stamp,
  };
};
