import type { DocBudgetConfig } from './types.ts';

/** Default atomic Markdown word-budget policy (`check-doc-budget`). */
export const DEFAULT_DOC_BUDGET_CONFIG: Required<DocBudgetConfig> = {
  maxWords: 2500,
  includeGlobs: [
    'README.md',
    'DEMO.md',
    'CONTRIBUTING.md',
    'CODEBASE_TOUR.md',
    'docs/**/*.md',
    'runbooks/**/*.md',
    'provenance/**/*.md',
  ],
  excludeGlobs: ['node_modules/**', 'dist*/**', 'archive/**'],
};
