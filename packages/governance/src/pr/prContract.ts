import fs from 'node:fs/promises';
import path from 'node:path';
import { DEFAULT_PR_POLICY } from '../config/defaults/changesetDefaults.ts';

/** Default HTML comment marker used for idempotent live changeset preview comments. */
export const CHANGESET_COMMENT_MARKER = DEFAULT_PR_POLICY.previewCommentMarker;

/** @deprecated Use `CHANGESET_COMMENT_MARKER` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export const PR_COMMENT_MARKER = CHANGESET_COMMENT_MARKER;

/** Default required markdown sections verified inside repository PR/MR templates. */
export const REQUIRED_PR_TEMPLATE_SECTIONS: readonly string[] = Object.freeze([
  ...DEFAULT_PR_POLICY.requiredTemplateSections,
]);

/** Deployment metadata rendered into an idempotent changeset preview status comment. */
export interface RenderChangesetCommentInput {
  readonly previewUrl: string;
  readonly manifestUrl: string;
  readonly commitSha: string;
  readonly subpaths?: readonly string[];
  readonly retentionDays?: number;
  readonly retentionMechanism?: string;
  readonly verified?: boolean;
  readonly commentMarker?: string;
}

/** @deprecated Use `RenderChangesetCommentInput` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type RenderPrCommentInput = RenderChangesetCommentInput;

/** Outcome of checking a PR template or PR body against required section headings. */
export interface PrTemplateValidationResult {
  readonly ok: boolean;
  readonly missingSections: readonly string[];
}

/** Parameterized options for checking repository PR template hygiene. */
export interface RepoQualityContractOptions {
  readonly templatePaths?: readonly string[];
  readonly requiredTemplateSections?: readonly string[];
}

/** Structured outcome returned by `checkRepoQualityContract`. */
export interface RepoQualityContractResult {
  readonly ok: boolean;
  readonly templatePath: string;
  readonly missingSections: readonly string[];
}

/** Renders a provider-neutral live preview status comment for a GitHub PR or GitLab MR. */
export const renderChangesetPreviewComment = (input: RenderChangesetCommentInput): string => {
  const retentionDays = input.retentionDays ?? DEFAULT_PR_POLICY.previewRetentionDays;
  const retentionMechanism = input.retentionMechanism ?? 'configured storage lifecycle policy';
  const marker = input.commentMarker ?? CHANGESET_COMMENT_MARKER;
  const statusLine =
    input.verified === undefined
      ? '- **Smoke Verification:** Pending'
      : input.verified
        ? '- **Smoke Verification:** Passed (`version.json` SHA + deep-link rewrite verified)'
        : '- **Smoke Verification:** Failed — inspect workflow logs before merging';

  const basePreview = input.previewUrl.endsWith('/') ? input.previewUrl : `${input.previewUrl}/`;
  const subpathLines = (input.subpaths ?? [])
    .map((s) => s.replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
    .map((sub) => `  - \`/${sub}/\`: ${basePreview}${sub}/`);

  return [
    marker,
    '### Live Changeset Preview Deployed',
    '',
    `- **Preview URL:** ${input.previewUrl}`,
    ...subpathLines,
    `- **Build Manifest:** ${input.manifestUrl}`,
    `- **Commit:** \`${input.commitSha.slice(0, 8)}\``,
    statusLine,
    `- **Retention:** Automatically expires ${retentionDays} days after last update via ${retentionMechanism}.`,
  ].join('\n');
};

/** @deprecated Use `renderChangesetPreviewComment` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export const renderPrPreviewComment = (input: RenderPrCommentInput): string => {
  return renderChangesetPreviewComment(input);
};

export const validatePrTemplateContent = (
  markdown: string,
  requiredSections: readonly string[] = REQUIRED_PR_TEMPLATE_SECTIONS,
): PrTemplateValidationResult => {
  const missingSections = requiredSections.filter((section) => {
    const escaped = section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const headingPattern = new RegExp(`^##\\s+${escaped}`, 'mi');
    return !headingPattern.test(markdown);
  });

  return {
    ok: missingSections.length === 0,
    missingSections,
  };
};

export const checkRepoQualityContract = async (
  repoRoot: string,
  options: RepoQualityContractOptions = {},
): Promise<RepoQualityContractResult> => {
  const templatePaths = options.templatePaths ?? DEFAULT_PR_POLICY.templatePaths;
  const requiredSections = options.requiredTemplateSections ?? REQUIRED_PR_TEMPLATE_SECTIONS;

  for (const relPath of templatePaths) {
    const fullPath = path.join(repoRoot, relPath);
    try {
      const content = await fs.readFile(fullPath, 'utf8');
      const result = validatePrTemplateContent(content, requiredSections);
      return { ok: result.ok, templatePath: fullPath, missingSections: result.missingSections };
    } catch (err) {
      // Try the next configured template path candidate.
      void err;
    }
  }

  return {
    ok: false,
    templatePath: path.join(repoRoot, templatePaths[0] ?? '.github/PULL_REQUEST_TEMPLATE.md'),
    missingSections: [...requiredSections],
  };
};
