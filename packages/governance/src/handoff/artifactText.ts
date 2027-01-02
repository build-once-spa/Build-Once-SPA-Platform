import type { FindingSeverity } from '@build-once-spa/contracts/governance';

/** Shared result types and deterministic text helpers for handoff artifact gates. */
export type GateSeverity = FindingSeverity;

/** One deterministic finding emitted by a handoff artifact validator. */
export interface HandoffGateFinding {
  readonly code: string;
  readonly severity: GateSeverity;
  readonly message: string;
}

const PLACEHOLDER_WORDS = /^(?:tbd|todo|tba|n\/?a|none|pending|placeholder|fill|lorem|ipsum|sample|example|\.\.\.)$/i;
const MARKUP = /[#>*_`~|[\](){}:;,"'!?]+/g;

/** Converts markdown-heavy content into trimmed, meaningful words for semantic filler checks. */
export const meaningfulWords = (text: string): string[] => {
  return text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(MARKUP, ' ')
    .split(/\s+/)
    .map((word) => word.replace(/^[-–—•]+|[-–—•]+$/g, '').trim())
    .filter((word) => word.length > 1 && !PLACEHOLDER_WORDS.test(word));
};

/** Returns true when text carries at least `minWords` non-placeholder words. */
export const isSubstantive = (text: string, minWords = 3): boolean => {
  const words = meaningfulWords(text);
  if (words.length < minWords) return false;
  return !/\b(?:tbd|todo|placeholder|lorem ipsum|fill (?:in|me))\b/i.test(text);
};

/** Returns true when a marker line or its immediate following non-empty line has substantive content. */
export const hasSubstantiveMarker = (text: string, marker: RegExp): boolean => {
  const lines = text.split('\n');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (!marker.test(line)) continue;
    const stripped = line.replace(marker, ' ');
    if (/[A-Za-z0-9]/.test(stripped)) return isSubstantive(stripped, 3);
    const next = lines.slice(index + 1).find((candidate) => candidate.trim().length > 0);
    if (next !== undefined && !/^#{1,6}\s/.test(next) && isSubstantive(next, 4)) return true;
  }
  return false;
};

/** Builds a pass/fail result from collected findings (warnings never fail the gate). */
export const okFromFindings = (findings: readonly HandoffGateFinding[]): boolean => {
  return findings.every((finding) => finding.severity !== 'error');
};
