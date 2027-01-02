import type { PublishSafetyFinding } from './types.ts';
import { FORBIDDEN_PROMO_CONTENT_PATTERNS } from './publishSafetyPatterns.ts';

const SECRET_PATTERNS: ReadonlyArray<{ readonly label: string; readonly re: RegExp }> = [
  { label: 'GitHub classic token', re: new RegExp(`${['gh', '[pousr]_'].join('')}[A-Za-z0-9_]{20,}`) },
  { label: 'GitHub fine-grained PAT', re: new RegExp(`${['github', '_pat_'].join('')}[A-Za-z0-9_]{20,}`) },
  { label: 'AWS access key ID', re: new RegExp(`${['AK', 'IA'].join('')}[0-9A-Z]{16}`) },
  { label: 'Private key material', re: new RegExp(`-----${['BEGIN', '(?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY'].join(' ')}-----`) },
  { label: 'Slack token', re: new RegExp(`${['xo', 'x[baprs]-'].join('')}[A-Za-z0-9-]{10,}`) },
];

const WORKSTATION_PATH_RE = new RegExp(`(?:^|[\\s"'=(\`,])(?:${['/Us', 'ers/'].join('')}[A-Za-z0-9._-]+/|${['C:\\\\Us', 'ers\\\\'].join('')}[A-Za-z0-9._-]+\\\\|${['/ho', 'me/'].join('')}[A-Za-z0-9._-]+/)`);

/** Scans a single text file for secret tokens, workstation paths, and forbidden promotional/custom terms. */
export const scanPublishSafetyContent = (
  relPath: string,
  text: string,
  forbiddenTerms: readonly string[],
  findings: PublishSafetyFinding[],
): void => {
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    if (line.includes('publish-safety-allow') || line.includes('rfc-allow')) continue;

    for (const pat of SECRET_PATTERNS) {
      if (pat.re.test(line)) {
        findings.push({
          file: relPath,
          line: i + 1,
          category: 'secret-pattern',
          severity: 'error',
          message: `Potential ${pat.label} detected.`,
        });
      }
    }

    if (WORKSTATION_PATH_RE.test(line)) {
      findings.push({
        file: relPath,
        line: i + 1,
        category: 'workstation-path',
        severity: 'error',
        message: 'Hardcoded local workstation path detected.',
      });
    }

    const lower = line.toLowerCase();
    for (const pattern of FORBIDDEN_PROMO_CONTENT_PATTERNS) {
      if (lower.includes(pattern.toLowerCase())) {
        findings.push({
          file: relPath,
          line: i + 1,
          category: 'forbidden-term',
          severity: 'error',
          message: `Forbidden promotional/outreach content "${pattern}" detected.`,
        });
      }
    }

    for (const term of forbiddenTerms) {
      if (term && lower.includes(term.toLowerCase())) {
        findings.push({
          file: relPath,
          line: i + 1,
          category: 'forbidden-term',
          severity: 'error',
          message: `Configured forbidden term "${term}" detected.`,
        });
      }
    }
  }
};
