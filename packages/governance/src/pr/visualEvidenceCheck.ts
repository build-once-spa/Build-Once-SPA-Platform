import type { ResolvedGovernanceConfig, VisualEvidenceSurfaceConfig } from '../config/types.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';

/** Finding emitted by the diff-scoped RFC-005 §2.6 visual evidence check. */
export interface VisualEvidenceFinding {
  readonly code: 'MISSING_VISUAL_EVIDENCE' | 'RELATIVE_VISUAL_EVIDENCE_PATH';
  readonly severity: 'error';
  readonly message: string;
}

/** Input evaluated by `evaluateVisualEvidence`. */
export interface VisualEvidenceInput {
  readonly body: string;
  readonly labels?: readonly string[];
  readonly changedPaths: readonly string[];
}

const NO_VISUAL_CHANGE_RE = /^\s*(?:[-*]\s*)?(?:\*\*)?No visual change(?:\*\*)?\s*:\s*\S.+$/mi;
const VISUAL_SECTION_HEADER_RE = /^##\s+Before\s*&\s*After\s+Visual\s+Evidence\b.*$/mi;
const HOSTED_IMAGE_RE =
  /!\[[^\]]*\]\(https?:\/\/[^)\s]+\)|<img\s[^>]*src=["']https?:\/\/[^"'\s]+["']/gi;
const RELATIVE_IMAGE_RE =
  /!\[[^\]]*\]\((?!https?:\/\/)[^)\s]+\.(?:png|jpe?g|webp)(?:[?#][^)\s]*)?\)|<img\s[^>]*src=["'](?!https?:\/\/)[^"'\s]+\.(?:png|jpe?g|webp)(?:[?#][^)\s]*)?["']/gi;
const AUTO_SURFACE_RE = /^(?:examples|apps)\/([^/]+)\//i;

function extractSection(body: string, headingRe: RegExp): string | null {
  const match = headingRe.exec(body);
  if (!match || match.index === undefined) return null;

  const rest = body.slice(match.index + match[0].length);
  const nextHeading = /\n##\s+/.exec(rest);
  return nextHeading ? rest.slice(0, nextHeading.index) : rest;
}

function resolveAffectedSurfaces(
  matchedUiFiles: readonly string[],
  policy: ResolvedGovernanceConfig['prPolicy']['visualEvidence'],
): readonly VisualEvidenceSurfaceConfig[] {
  if (policy.surfaces.length > 0) {
    const sharedTouched =
      policy.sharedUiGlobs.length > 0 &&
      matchedUiFiles.some((p) => matchesGlobPatterns(p, policy.sharedUiGlobs, policy.excludeGlobs));
    if (sharedTouched) return policy.surfaces;

    return policy.surfaces.filter((surface) =>
      matchedUiFiles.some((p) => matchesGlobPatterns(p, surface.globs, policy.excludeGlobs)),
    );
  }

  const inferred = new Set<string>();
  for (const filePath of matchedUiFiles) {
    const m = AUTO_SURFACE_RE.exec(filePath);
    if (m?.[1] && m[1].toLowerCase() !== 'shared') inferred.add(m[1]);
  }
  if (inferred.size < 2) return [];

  return [...inferred].map((id) => ({ id, label: id, globs: [] }));
}

function surfaceMentionedInSection(section: string, surface: VisualEvidenceSurfaceConfig): boolean {
  const lower = section.toLowerCase();
  const tokens = [surface.id, surface.label, surface.endpoint]
    .filter((v): v is string => Boolean(v && v.trim().length > 1))
    .map((v) => v.trim().toLowerCase());

  return tokens.some((token) => lower.includes(token));
}

function surfaceExemptInBody(body: string, surface: VisualEvidenceSurfaceConfig): boolean {
  const tokens = [surface.id, surface.label, surface.endpoint].filter(
    (v): v is string => Boolean(v && v.trim().length > 1),
  );
  return tokens.some((token) => {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`No visual change\\s*\\(${escaped}\\)\\s*:\\s*\\S+`, 'i').test(body);
  });
}

/**
 * Enforces diff-scoped RFC-005 §2.6 Before & After Visual Evidence on UI PRs, including
 * per-surface / per-endpoint coverage (`2 * N` images + explicit surface mentions, `PM-003`).
 */
export function evaluateVisualEvidence(
  input: VisualEvidenceInput,
  policy: ResolvedGovernanceConfig['prPolicy']['visualEvidence'],
): VisualEvidenceFinding[] {
  if (!policy.enabled) return [];

  const effectiveUiGlobs = [
    ...policy.uiGlobs,
    ...policy.sharedUiGlobs,
    ...policy.surfaces.flatMap((surface) => surface.globs),
  ];
  const matchedUiFiles = input.changedPaths.filter((p) =>
    matchesGlobPatterns(p, effectiveUiGlobs, policy.excludeGlobs),
  );
  if (matchedUiFiles.length === 0) return [];

  const labels = (input.labels ?? []).map((l) => l.toLowerCase());
  const isExemptLabel = policy.exemptLabels.some((ex) => labels.includes(ex.toLowerCase()));
  if (isExemptLabel || NO_VISUAL_CHANGE_RE.test(input.body)) return [];

  const findings: VisualEvidenceFinding[] = [];
  const relativeMatches = input.body.match(RELATIVE_IMAGE_RE);

  if (relativeMatches && relativeMatches.length > 0) {
    findings.push({
      code: 'RELATIVE_VISUAL_EVIDENCE_PATH',
      severity: 'error',
      message:
        'Visual evidence must use hosted https:// image URLs; relative repository .png/.jpg/.webp paths are forbidden in PR bodies (RFC-005 §2.6).',
    });
  }

  const section = extractSection(input.body, VISUAL_SECTION_HEADER_RE);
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

    findings.push({
      code: 'MISSING_VISUAL_EVIDENCE',
      severity: 'error',
      message: `UI files changed (${matchedUiFiles.slice(0, 3).join(', ')}); add "## Before & After Visual Evidence" with >= ${requiredImages} hosted https:// images (found ${hostedCount}), a "No visual change: <reason>" line, or label "${policy.exemptLabels[0] ?? 'chore:no-ui-visual-change'}".${surfaceDetail}`,
    });
  }

  return findings;
}
