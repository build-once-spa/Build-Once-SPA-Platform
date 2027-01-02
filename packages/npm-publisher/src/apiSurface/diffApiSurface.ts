import { SEMVER_BUMP } from '../config/apiSurfaceEnums.ts';
import { diffMembers, diffParameters } from './diffMatchers.ts';
import { compareAscii } from './dtsParseHelpers.ts';
import { API_SURFACE_SCHEMA_VERSION } from './errors.ts';
import type {
  ApiChangeItem,
  ApiExportEntry,
  ApiSurfaceDiffReport,
  ApiSurfaceSnapshot,
  DeprecationNotice,
  SemverBump,
} from './types.ts';

const diffMatchedExport = (before: ApiExportEntry, after: ApiExportEntry): ApiChangeItem[] => {
  if (before.kind !== after.kind) {
    return [{
      symbol: before.name,
      kind: 'kind-changed',
      bump: SEMVER_BUMP.MAJOR,
      breaking: true,
      message: `Changed export kind for "${before.name}" from ${before.kind} to ${after.kind}`,
      before: before.kind,
      after: after.kind,
    }];
  }

  if (before.kind === 'function') {
    const changes = diffParameters(before.name, before.parameters ?? [], after.parameters ?? []);
    if (before.returnType !== after.returnType) {
      changes.push({
        symbol: before.name,
        kind: 'return-type-changed',
        bump: SEMVER_BUMP.MAJOR,
        breaking: true,
        message: `Changed return type of "${before.name}"`,
        ...(before.returnType !== undefined ? { before: before.returnType } : {}),
        ...(after.returnType !== undefined ? { after: after.returnType } : {}),
      });
    }
    return changes;
  }

  if (before.members || after.members) {
    return diffMembers(before.name, before.members ?? [], after.members ?? []);
  }

  if (before.signature !== after.signature) {
    return [{
      symbol: before.name,
      kind: 'type-changed',
      bump: SEMVER_BUMP.MAJOR,
      breaking: true,
      message: `Changed type signature of "${before.name}"`,
      before: before.signature,
      after: after.signature,
    }];
  }
  return [];
};

/** Diffs two API surface snapshots and classifies breaking, additive, and patch SemVer impact. */
export const diffApiSurface = (before: ApiSurfaceSnapshot, after: ApiSurfaceSnapshot): ApiSurfaceDiffReport => {
  const beforeMap = new Map(before.exports.map((e) => [e.name, e]));
  const afterMap = new Map(after.exports.map((e) => [e.name, e]));
  const symbols = [...new Set([...beforeMap.keys(), ...afterMap.keys()])].sort(compareAscii);

  const changes: ApiChangeItem[] = [];
  const deprecations: DeprecationNotice[] = [];
  let added = 0;
  let removed = 0;
  let changed = 0;

  for (const symbol of symbols) {
    const b = beforeMap.get(symbol);
    const a = afterMap.get(symbol);
    if (a?.deprecated) deprecations.push({ symbol, reason: a.deprecated });

    if (b && !a) {
      removed += 1;
      changes.push({
        symbol,
        kind: 'removed-export',
        bump: SEMVER_BUMP.MAJOR,
        breaking: true,
        message: `Removed public export "${symbol}"`,
        before: b.signature,
      });
    } else if (!b && a) {
      added += 1;
      changes.push({
        symbol,
        kind: 'added-export',
        bump: SEMVER_BUMP.MINOR,
        breaking: false,
        message: `Added public export "${symbol}"`,
        after: a.signature,
      });
    } else if (b && a) {
      const itemChanges = diffMatchedExport(b, a);
      if (itemChanges.length > 0) changed += 1;
      changes.push(...itemChanges);
    }
  }

  changes.sort((x, y) => compareAscii(x.symbol, y.symbol) || compareAscii(x.kind, y.kind));
  deprecations.sort((x, y) => compareAscii(x.symbol, y.symbol));

  const breakingCount = changes.filter((c) => c.breaking).length;
  let recommendedBump: SemverBump = SEMVER_BUMP.NONE;
  if (breakingCount > 0) recommendedBump = SEMVER_BUMP.MAJOR;
  else if (changes.some((c) => c.bump === SEMVER_BUMP.MINOR)) recommendedBump = SEMVER_BUMP.MINOR;
  else if (changes.some((c) => c.bump === SEMVER_BUMP.PATCH)) recommendedBump = SEMVER_BUMP.PATCH;

  return {
    schemaVersion: API_SURFACE_SCHEMA_VERSION,
    recommendedBump,
    breaking: breakingCount > 0,
    summary: {
      added,
      removed,
      changed,
      breaking: breakingCount,
    },
    changes,
    deprecations,
  };
};
