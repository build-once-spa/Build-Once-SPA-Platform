import type * as TsModule from 'typescript';
import { checkNoUnionStringWidening } from './noUnionStringWidening.ts';
import { checkNoUntypedRecordParam } from './noUntypedRecordParam.ts';
import { checkNoWideStateString } from './noWideStateString.ts';
import { checkRequireClosedEnumGuard } from './requireClosedEnumGuard.ts';

/** Runs all 4 `strictClosedParams` AST guards on one non-test TypeScript source file. */
export const checkStrictClosedParams = (
  ts: typeof TsModule,
  sf: TsModule.SourceFile,
  relPath: string,
  isTest = false,
): string[] => {
  if (isTest) return [];
  return [
    ...checkNoUnionStringWidening(ts, sf, relPath),
    ...checkNoWideStateString(ts, sf, relPath),
    ...checkRequireClosedEnumGuard(ts, sf, relPath),
    ...checkNoUntypedRecordParam(ts, sf, relPath),
  ];
};
