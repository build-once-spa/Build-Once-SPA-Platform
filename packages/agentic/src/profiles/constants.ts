import type { AgenticTaskClass, ContextProfileSpec } from './types.ts';

/** Centralized default fallbacks for focused context profile rendering and scoping. */
export const CONTEXT_PROFILE_DEFAULTS = /*#__PURE__*/ Object.freeze({
  ADAPTER_KIND: 'agents-md',
} as const);

/** Six canonical RFC-007 §2 task classes governing focused context and least-privilege tool floors. */
export const CANONICAL_TASK_CLASSES: readonly AgenticTaskClass[] = [
  'read-only-audit',
  'docs-only',
  'code-and-unit-test',
  'ui-surface',
  'cloud-iam-or-ci',
  'release-or-incident',
] as const;

/** Type guard verifying that an arbitrary string is one of the six canonical task classes. */
export const isAgenticTaskClass = (value: string): value is AgenticTaskClass => {
  return CANONICAL_TASK_CLASSES.some((taskClass) => taskClass === value);
};

/** Built-in RFC-007 §2 focused context profiles selecting only task-relevant L2 modules. */
export const DEFAULT_CONTEXT_PROFILES: Readonly<Record<AgenticTaskClass, ContextProfileSpec>> = {
  'read-only-audit': {
    taskClass: 'read-only-audit',
    description: 'Codebase inspection, RFC/security review, and root-cause triage.',
    moduleGlobs: ['communication-core', 'communication-evidence', 'workspace-rules', 'repo-map*'],
    includeEnvironment: false,
    maxActiveBytes: 24_576,
  },
  'docs-only': {
    taskClass: 'docs-only',
    description: 'RFCs, READMEs, runbooks, Mermaid diagrams, and link/hero audits.',
    moduleGlobs: ['docs-and-ux-copy', 'communication-evidence', 'docs*', 'oss-docs*'],
    includeEnvironment: false,
    maxActiveBytes: 24_576,
  },
  'code-and-unit-test': {
    taskClass: 'code-and-unit-test',
    description: 'Library/CLI implementation, strict TypeScript refactors, and unit/wire tests.',
    moduleGlobs: ['code-and-ts-style', 'engineering-baseline', 'workspace-rules', 'toolchain-verification', 'context-pack', 'style*'],
    includeEnvironment: false,
    maxActiveBytes: 32_768,
  },
  'ui-surface': {
    taskClass: 'ui-surface',
    description: 'Web Components, CSS tokens, responsive layouts, and headless visual verification.',
    moduleGlobs: ['ui-and-device-craft', 'engineering-baseline', 'ui*', 'web-components*'],
    includeEnvironment: false,
    maxActiveBytes: 32_768,
  },
  'cloud-iam-or-ci': {
    taskClass: 'cloud-iam-or-ci',
    description: 'IaC, hosting adapters, OIDC/WIF, and CI/CD workflow changes.',
    moduleGlobs: ['cloud-ci-and-delivery', 'engineering-baseline', 'execution-efficiency', 'toolchain-verification', 'cloud*'],
    includeEnvironment: true,
    maxActiveBytes: 32_768,
  },
  'release-or-incident': {
    taskClass: 'release-or-incident',
    description: 'Post-merge verification, rollback execution, ticket delivery sync, and post-mortems.',
    moduleGlobs: ['cloud-ci-and-delivery', 'communication-evidence', 'execution-efficiency', 'toolchain-verification'],
    includeEnvironment: true,
    maxActiveBytes: 32_768,
  },
};
