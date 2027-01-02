/** Closed-world skill discovery source kinds. */
export const SKILL_SOURCE_KIND = /*#__PURE__*/ Object.freeze({
  FROM: 'from',
  WORKSPACE: 'workspace',
  NODE_MODULES: 'node_modules',
  STORE: 'store',
} as const);

/** Discovery source kind for a skill provider. */
export type SkillSourceKind = (typeof SKILL_SOURCE_KIND)[keyof typeof SKILL_SOURCE_KIND];

/** Closed-world scopes for exposing skills to a harness. */
export const SKILL_EXPOSE_SCOPE = /*#__PURE__*/ Object.freeze({
  USER: 'user',
  PROJECT: 'project',
} as const);

/** Scope for exposing skills to a harness. */
export type SkillExposeScope = (typeof SKILL_EXPOSE_SCOPE)[keyof typeof SKILL_EXPOSE_SCOPE];
