import type { ChangesetFileDiff } from '../changeset/types.ts';
import type { ResolvedGovernanceConfig } from '../config/types/resolved.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';
import {
  collectUiDependencyBumps,
  extractMarkdownSection,
  resolveAffectedSurfaces,
  surfaceExemptInBody,
  surfaceMentionedInSection,
} from './visualEvidenceHelpers.ts';

/** Finding emitted by the diff-scoped RFC-005 §2.6 visual evidence check. */
export interface VisualEvidenceFinding {
  readonly code: 'MISSING_VISUAL_EVIDENCE' | 'RELATIVE_VISUAL_EVIDENCE_PATH';
  readonly severity: 'warn' | 'error';
  readonly message: string;
}

/** Input evaluated by `evaluateVisualEvidence`. */
export interface VisualEvidenceInput {
  readonly body: string;
  readonly labels?: readonly string[];
  readonly changedPaths: readonly string[];
  readonly changedFiles?: readonly ChangesetFileDiff[];
}

const NO_VISUAL_CHANGE_RE = /^\s*(?:[-*]\s*)?(?:\*\*)?No visual change(?:\*\*)?\s*:\s*\S.+$/mi;
const VISUAL_SECTION_HEADER_RE = /^##\s+Before\s*&\s*After\s+Visual\s+Evidence\b.*$/mi;
const HOSTED_IMAGE_RE =
  /!\[[^\]]*\]\(https?:\/\/[^)\s]+\)|<img\s[^>]*src=["']https?:\/\/[^"'\s]+["']/gi;
const RELATIVE_IMAGE_RE =
  /!\[[^\]]*\]\((?!https?:\/\/)[^)\s]+\.(?:png|jpe?g|webp)(?:[?#][^)\s]*)?\)|<img\s[^>]*src=["'](?!https?:\/\/)[^"'\s]+\.(?:png|jpe?g|webp)(?:[?#][^)\s]*)?["']/gi;

/**
 * Enforces diff-scoped RFC-005 §2.6 Before & After Visual Evidence on UI PRs, including
 * per-surface / per-endpoint coverage (`2 * N` images + explicit surface mentions, `PM-003`)
 * and effectively-UI-changing dependency bumps / shared workflow surface changes (`PM-010`).
 */
export const evaluateVisualEvidence = (
  input: VisualEvidenceInput,
  policy: ResolvedGovernanceConfig['prPolicy']['visualEvidence'],
): VisualEvidenceFinding[] => {
  if (!policy.enabled) return [];

  const effectiveUiGlobs = [
    ...policy.uiGlobs,
    ...policy.sharedUiGlobs,
    ...policy.surfaces.flatMap((surface) => surface.globs),
    ...policy.uiWorkflowGlobs,
  ];
  const matchedUiFiles = input.changedPaths.filter((p) =>
    matchesGlobPatterns(p, effectiveUiGlobs, policy.excludeGlobs),
  );

  const uiDependencyBumps = input.changedFiles
    ? collectUiDependencyBumps(input.changedFiles, policy)
    : [];
  if (matchedUiFiles.length === 0 && uiDependencyBumps.length === 0) return [];

  const labels = (input.labels ?? []).map((l) => l.toLowerCase());
  const isExemptLabel = policy.exemptLabels.some((ex) => labels.includes(ex.toLowerCase()));
  if (isExemptLabel || NO_VISUAL_CHANGE_RE.test(input.body)) return [];

  const severity = policy.mode ?? 'warn';
  const findings: VisualEvidenceFinding[] = [];
  const relativeMatches = input.body.match(RELATIVE_IMAGE_RE);

  if (relativeMatches && relativeMatches.length > 0) {
    findings.push({
      code: 'RELATIVE_VISUAL_EVIDENCE_PATH',
      severity,
      message:
        'Visual evidence must use hosted https:// image URLs; relative repository .png/.jpg/.webp paths are forbidden in PR bodies (RFC-005 §2.6).',
    });
  }

  const section = extractMarkdownSection(input.body, VISUAL_SECTION_HEADER_RE);
  const hostedCount = section ? (section.match(HOSTED_IMAGE_RE)?.length ?? 0) : 0;
  const affectedSurfaces = resolveAffectedSurfaces(matchedUiFiles, policy).filter(
    (surface) => !surfaceExemptInBody(input.body, surface),
  );
  const requiredImages = 2 * Math.max(1, affectedSurfaces.length);
  const missingSurfaces =
    affectedSurfaces.length >= 2 && section
      ? affectedSurfaces.filter((surface) => !surfaceMentionedInSection(section, surface))
      : [];

  if (!section || hostedCount < requiredImages || missingSurfaces.length > 0) {
    const surfaceDetail =
      affectedSurfaces.length >= 2
        ? ` Affected surfaces (${affectedSurfaces.length}): ${affectedSurfaces.map((s) => s.endpoint ? `${s.label ?? s.id} (${s.endpoint})` : (s.label ?? s.id)).join(', ')}.${missingSurfaces.length > 0 ? ` Missing surface section/mention: ${missingSurfaces.map((s) => s.label ?? s.id).join(', ')}.` : ''}`
        : '';
    const dependencyDetail =
      uiDependencyBumps.length > 0
        ? `UI-affecting dependency bump(s): ${uiDependencyBumps.slice(0, 5).join(', ')}${uiDependencyBumps.length > 5 ? ', …' : ''}. Record Before/After versions + commit SHAs; `
        : `UI files changed (${matchedUiFiles.slice(0, 3).join(', ')}); `;

    findings.push({
      code: 'MISSING_VISUAL_EVIDENCE',
      severity,
      message: `${dependencyDetail}add "## Before & After Visual Evidence" with >= ${requiredImages} hosted https:// images (found ${hostedCount}), a "No visual change: <reason>" line (verified pixel-neutral only), or label "${policy.exemptLabels[0] ?? 'chore:no-ui-visual-change'}".${surfaceDetail}`,
    });
  }

  return findings;
};
