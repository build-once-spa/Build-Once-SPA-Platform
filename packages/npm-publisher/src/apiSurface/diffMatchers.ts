import { SEMVER_BUMP } from '../config/apiSurfaceEnums.ts';
import { compareAscii } from './dtsParseHelpers.ts';
import type {
  ApiChangeItem,
  ApiMemberSnapshot,
  ApiParameterSnapshot,
} from './types.ts';

/** Diffs ordered function parameter lists for breaking/additive/compatible changes. */
export const diffParameters = (
  symbol: string,
  beforeParams: ReadonlyArray<ApiParameterSnapshot>,
  afterParams: ReadonlyArray<ApiParameterSnapshot>,
): ApiChangeItem[] => {
  const changes: ApiChangeItem[] = [];
  const maxLen = Math.max(beforeParams.length, afterParams.length);

  for (let i = 0; i < maxLen; i += 1) {
    const bp = beforeParams[i];
    const ap = afterParams[i];
    if (bp && !ap) {
      changes.push({
        symbol,
        kind: 'parameter-removed',
        bump: SEMVER_BUMP.MAJOR,
        breaking: true,
        message: `Removed parameter "${bp.name}" from ${symbol}`,
        before: `${bp.name}: ${bp.type}`,
      });
    } else if (!bp && ap) {
      const breaking = !ap.optional;
      changes.push({
        symbol,
        kind: breaking ? 'parameter-added-required' : 'parameter-added-optional',
        bump: breaking ? SEMVER_BUMP.MAJOR : SEMVER_BUMP.MINOR,
        breaking,
        message: `Added ${breaking ? 'required' : 'optional'} parameter "${ap.name}" to ${symbol}`,
        after: `${ap.name}${ap.optional ? '?' : ''}: ${ap.type}`,
      });
    } else if (bp && ap) {
      const narrowed = bp.optional && !ap.optional;
      const widened = !bp.optional && ap.optional;
      if (narrowed || bp.type !== ap.type || bp.rest !== ap.rest) {
        changes.push({
          symbol,
          kind: 'parameter-type-changed',
          bump: SEMVER_BUMP.MAJOR,
          breaking: true,
          message: `Incompatible parameter "${bp.name}" change in ${symbol}`,
          before: `${bp.name}${bp.optional ? '?' : ''}: ${bp.type}`,
          after: `${ap.name}${ap.optional ? '?' : ''}: ${ap.type}`,
        });
      } else if (widened) {
        changes.push({
          symbol,
          kind: 'parameter-type-changed',
          bump: SEMVER_BUMP.MINOR,
          breaking: false,
          message: `Widened parameter "${bp.name}" to optional in ${symbol}`,
          before: `${bp.name}: ${bp.type}`,
          after: `${ap.name}?: ${ap.type}`,
        });
      }
    }
  }
  return changes;
};

/** Diffs sorted interface, class, enum, or object-type members. */
export const diffMembers = (
  symbol: string,
  beforeMembers: ReadonlyArray<ApiMemberSnapshot>,
  afterMembers: ReadonlyArray<ApiMemberSnapshot>,
): ApiChangeItem[] => {
  const changes: ApiChangeItem[] = [];
  const beforeMap = new Map(beforeMembers.map((m) => [m.name, m]));
  const afterMap = new Map(afterMembers.map((m) => [m.name, m]));
  const names = [...new Set([...beforeMap.keys(), ...afterMap.keys()])].sort(compareAscii);

  for (const name of names) {
    const bm = beforeMap.get(name);
    const am = afterMap.get(name);
    if (bm && !am) {
      changes.push({
        symbol,
        kind: 'member-removed',
        bump: SEMVER_BUMP.MAJOR,
        breaking: true,
        message: `Removed member "${name}" from ${symbol}`,
        before: bm.type,
      });
    } else if (!bm && am) {
      const breaking = !am.optional;
      changes.push({
        symbol,
        kind: breaking ? 'member-added' : 'member-added',
        bump: breaking ? SEMVER_BUMP.MAJOR : SEMVER_BUMP.MINOR,
        breaking,
        message: `Added ${breaking ? 'required' : 'optional'} member "${name}" to ${symbol}`,
        after: am.type,
      });
    } else if (bm && am) {
      if (bm.readonly !== am.readonly) {
        changes.push({
          symbol,
          kind: 'readonly-changed',
          bump: SEMVER_BUMP.MAJOR,
          breaking: true,
          message: `Changed readonly modifier on "${symbol}.${name}"`,
          before: bm.readonly ? 'readonly' : 'mutable',
          after: am.readonly ? 'readonly' : 'mutable',
        });
      }
      if (bm.type !== am.type || (bm.optional && !am.optional)) {
        changes.push({
          symbol,
          kind: 'member-type-changed',
          bump: SEMVER_BUMP.MAJOR,
          breaking: true,
          message: `Incompatible member "${symbol}.${name}" type change`,
          before: `${bm.optional ? '?' : ''}${bm.type}`,
          after: `${am.optional ? '?' : ''}${am.type}`,
        });
      } else if (!bm.optional && am.optional) {
        changes.push({
          symbol,
          kind: 'member-type-changed',
          bump: SEMVER_BUMP.MINOR,
          breaking: false,
          message: `Made member "${symbol}.${name}" optional`,
          before: bm.type,
          after: `?${am.type}`,
        });
      }
    }
  }
  return changes;
};
