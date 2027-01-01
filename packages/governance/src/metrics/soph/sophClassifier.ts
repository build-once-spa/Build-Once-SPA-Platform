import { SophAttributionValidationError } from './sophConfig.ts';
import { detectSophLanguage, scoreLanguageSophistication } from './sophLanguagePatterns.ts';
import { SOPH_ATTRIBUTION_ERROR_CODE } from './sophLanguageRegistries.ts';
import { SOPH_ATTRIBUTION_KIND } from './sophRegistries.ts';
import type { SophAttributionConfig, SophAttributionKind, SophChangeRecordInput } from './types.ts';

/** Rounds a numeric metric deterministically to 4 decimal places. */
export const round4 = (n: number): number => Number(n.toFixed(4));

/** Resolves sophistication delta and matched language patterns for a change record. */
export const resolveDeltaAndPatterns = (
  change: SophChangeRecordInput,
): { readonly sophDelta: number; readonly matchedPatterns: readonly string[] } => {
  const language = detectSophLanguage(change.filePath, change.language);
  const afterEval =
    change.afterContent !== undefined
      ? scoreLanguageSophistication(language, change.afterContent)
      : { score: 0, matchedPatterns: [] };

  if (change.sophDelta !== undefined) {
    return { sophDelta: round4(change.sophDelta), matchedPatterns: afterEval.matchedPatterns };
  }

  const beforeEval =
    change.beforeContent !== undefined
      ? scoreLanguageSophistication(language, change.beforeContent)
      : { score: 0, matchedPatterns: [] };

  return { sophDelta: round4(afterEval.score - beforeEval.score), matchedPatterns: afterEval.matchedPatterns };
};

/** Classifies a change as `introduced`, `own-modified`, or `other-modified` using `firstAuthorMap`. */
export const classifySophChange = (
  change: SophChangeRecordInput,
  firstAuthorMap: Readonly<Record<string, string>>,
  config: SophAttributionConfig,
): { readonly kind: SophAttributionKind; readonly firstAuthorId: string | null } => {
  const mappedFirstAuthor = Object.hasOwn(firstAuthorMap, change.filePath)
    ? firstAuthorMap[change.filePath]
    : undefined;

  if (change.isNewFile === true || (change.isNewFile !== false && mappedFirstAuthor === undefined)) {
    return { kind: SOPH_ATTRIBUTION_KIND.INTRODUCED, firstAuthorId: mappedFirstAuthor ?? null };
  }

  if (mappedFirstAuthor === undefined) {
    if (config.requireFirstAuthorForModified) {
      throw new SophAttributionValidationError(
        `Missing firstAuthorMap entry for modified file "${change.filePath}".`,
        SOPH_ATTRIBUTION_ERROR_CODE.MISSING_FIRST_AUTHOR,
      );
    }
    return { kind: SOPH_ATTRIBUTION_KIND.INTRODUCED, firstAuthorId: null };
  }

  return mappedFirstAuthor === change.authorId
    ? { kind: SOPH_ATTRIBUTION_KIND.OWN_MODIFIED, firstAuthorId: mappedFirstAuthor }
    : { kind: SOPH_ATTRIBUTION_KIND.OTHER_MODIFIED, firstAuthorId: mappedFirstAuthor };
};
