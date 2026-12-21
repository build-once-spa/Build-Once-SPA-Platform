import type { ResolvedGovernanceConfig } from '../config/types.ts';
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
  /!\[[^\]]*\]\((?!https?:\/\/)[^)\s]+\.(?:png|jpe?g|webp)(?:[?#][^)\s]*)?\)|<img\s[^>]*src=["'](?!https?:\/\/)[^"'\s]+\.(?:png|jpe?g|webp)(?:[?#][^"'\s]*)?["']/gi;

function extractSection(body: string, headingRe: RegExp): string | null {
  const match = headingRe.exec(body);
  if (!match || match.index === undefined) return null;

  const rest = body.slice(match.index + match[0].length);
  const nextHeading = /\n##\s+/.exec(rest);
  return nextHeading ? rest.slice(0, nextHeading.index) : rest;
}

/**
 * Enforces diff-scoped RFC-005 §2.6 Before & After Visual Evidence on UI PRs.
 * Non-UI PRs (zero files matching `policy.uiGlobs`) pass with zero visual ceremony.
 */
export function evaluateVisualEvidence(
  input: VisualEvidenceInput,
  policy: ResolvedGovernanceConfig['prPolicy']['visualEvidence'],
): VisualEvidenceFinding[] {
  if (!policy.enabled) return [];

  const matchedUiFiles = input.changedPaths.filter((p) =>
    matchesGlobPatterns(p, policy.uiGlobs, policy.excludeGlobs),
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

  if (!section || hostedCount < 2) {
    findings.push({
      code: 'MISSING_VISUAL_EVIDENCE',
      severity: 'error',
      message: `UI files changed (${matchedUiFiles.slice(0, 3).join(', ')}); add "## Before & After Visual Evidence" with >= 2 hosted https:// images, a "No visual change: <reason>" line, or label "${policy.exemptLabels[0] ?? 'chore:no-ui-visual-change'}".`,
    });
  }

  return findings;
}
