import type { DefaultSkillPackEntry } from './types.ts';

/** Pure-data default skill pack package catalog bootstrapped into the isolated skill store. */
export const DEFAULT_SKILL_PACK: readonly DefaultSkillPackEntry[] = [
  { packageName: '@build-once-spa/governance', skills: ['rfc-001-audit', 'strict-ts-migration'] },
  { packageName: '@build-once-spa/npm-publisher', skills: ['npm-package-publish'] },
  {
    packageName: '@build-once-spa/docs-tooling',
    skills: ['oss-docs-and-demos', 'markdown-to-pdf-docs', 'study-guide-rigor'],
    optional: true,
  },
] as const;

/** Reads process environment variables at the skills defaults composition boundary. */
export const readSkillsRuntimeEnv = (): NodeJS.ProcessEnv => process.env;
