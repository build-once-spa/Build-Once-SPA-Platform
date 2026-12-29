import type { ChangesetFinding } from '../changeset/types.ts';

interface SecretMatchHit {
  readonly lineNumber: number | null;
  readonly addedIndex: number;
  readonly redacted: string;
}

const HUNK_HEADER_RE = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

/** Redacts a matched secret value, preserving at most a short non-sensitive prefix and length. */
export const redactMatchedSecret = (value: string): string => {
  if (value.length <= 4) {
    return `***[${value.length} chars]`;
  }
  const prefixLength = Math.min(4, Math.max(0, value.length - 4));
  return `${value.slice(0, prefixLength)}…[${value.length} chars]`;
};

const formatMatchLocations = (hits: readonly SecretMatchHit[]): string => {
  const lineNumbers = [...new Set(hits.map((h) => h.lineNumber).filter((n): n is number => n !== null))];
  if (lineNumbers.length > 0) {
    return lineNumbers.length === 1 ? `line ${lineNumbers[0]}` : `lines ${lineNumbers.join(', ')}`;
  }
  const addedIndices = [...new Set(hits.map((h) => h.addedIndex))];
  return addedIndices.length === 1
    ? `added diff line ${addedIndices[0]}`
    : `added diff lines ${addedIndices.join(', ')}`;
};

/** Scans added lines of a unified diff patch for forbidden content patterns with redacted line-level findings. */
export const scanPatchForbiddenContent = (
  filePath: string,
  patch: string,
  patterns: readonly string[],
): ChangesetFinding[] => {
  if (patterns.length === 0 || !patch) return [];

  const regexes = patterns.map((pattern) => ({ pattern, regex: new RegExp(pattern) }));
  const hitsByPattern = new Map<string, SecretMatchHit[]>();

  let currentLine = 0;
  let hasHunkHeader = false;
  let addedIndex = 0;

  for (const line of patch.split('\n')) {
    const hunkMatch = HUNK_HEADER_RE.exec(line);
    if (hunkMatch) {
      currentLine = Number(hunkMatch[1]);
      hasHunkHeader = true;
      continue;
    }

    if (line.startsWith(' ')) {
      currentLine += 1;
      continue;
    }

    if (!line.startsWith('+') || line.startsWith('+++')) continue;

    addedIndex += 1;
    const content = line.slice(1);
    const lineNumber = hasHunkHeader ? currentLine : null;
    currentLine += 1;

    for (const { pattern, regex } of regexes) {
      const match = regex.exec(content);
      if (!match) continue;

      const list = hitsByPattern.get(pattern) ?? [];
      list.push({ lineNumber, addedIndex, redacted: redactMatchedSecret(match[0]) });
      hitsByPattern.set(pattern, list);
    }
  }

  const findings: ChangesetFinding[] = [];
  for (const [pattern, hits] of hitsByPattern) {
    const count = hits.length;
    const firstHit = hits[0];
    if (!firstHit) continue;

    const locationLabel = formatMatchLocations(hits);
    findings.push({
      code: 'FORBIDDEN_CONTENT',
      severity: 'error',
      message: `Publish safety violation: forbidden pattern (${pattern}) matched in "${filePath}" at ${locationLabel} (${count} ${count === 1 ? 'match' : 'matches'}, redacted: "${firstHit.redacted}"). Remove the secret or build synthetic test fixtures dynamically.`,
    });
  }

  return findings;
};
