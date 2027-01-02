import type { ContextFinding, ContextSources } from './types.ts';

const ABSOLUTE_PATH = /(?:\/Users\/[A-Za-z0-9._-]+|[A-Za-z]:\\Users\\)/;
const HAND_TYPED_PIN = /\bRFC-\d{3}\s+v\d+\.\d+/;
const MS_PER_DAY = 86_400_000;

const SECRET_PATTERNS: readonly RegExp[] = [
  /ghp_[A-Za-z0-9]{20,}/,
  /github_pat_[A-Za-z0-9_]{20,}/,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\bsk-[A-Za-z0-9]{20,}/,
  /\bxox[bp]-[A-Za-z0-9-]{10,}/,
  /\bnpm_[A-Za-z0-9]{30,}/,
];

/** Flags local absolute user paths (skipped for absolute-path targets by the caller). */
export const scanAbsolutePaths = (label: string, text: string): ContextFinding[] => {
  if (!ABSOLUTE_PATH.test(text)) return [];

  return [{
    code: 'absolute-path',
    severity: 'error',
    path: label,
    message: 'Contains a local absolute user path (`/Users/...` or `C:\\Users\\...`).',
  }];
};

/** Flags secret-like tokens anywhere in a source or generated output. */
export const scanSecrets = (label: string, text: string): ContextFinding[] => {
  if (!SECRET_PATTERNS.some((pattern) => pattern.test(text))) return [];

  return [{
    code: 'secret-like',
    severity: 'error',
    path: label,
    message: 'Contains a secret-like token; remove it and rotate if it was real.',
  }];
};

/** Flags hand-typed RFC version pins in sources; pins must come from the manifest. */
export const scanHandTypedPins = (label: string, text: string): ContextFinding[] => {
  const match = HAND_TYPED_PIN.exec(text);
  if (!match) return [];

  return [{
    code: 'hand-typed-pin',
    severity: 'error',
    path: label,
    message: `Hand-typed RFC version pin "${match[0]}"; remove it, pins are generated from the manifest.`,
  }];
};

/** Warns (never fails) about environment facts whose `verifiedAt` is missing or older than `staleDays`. */
export const scanStaleEnvFacts = (
  label: string,
  sources: ContextSources,
  staleDays: number,
  now: Date,
): ContextFinding[] => {
  const findings: ContextFinding[] = [];

  for (const fact of sources.environment) {
    const verified = fact.verifiedAt === null ? Number.NaN : Date.parse(`${fact.verifiedAt}T00:00:00Z`);
    const ageDays = (now.getTime() - verified) / MS_PER_DAY;
    if (Number.isFinite(ageDays) && ageDays <= staleDays) continue;

    const when = fact.verifiedAt ?? 'never';
    findings.push({
      code: 'stale-env-fact',
      severity: 'warning',
      path: label,
      message: `Environment fact not verified within ${staleDays} days (verifiedAt: ${when}): ${fact.text}`,
    });
  }

  return findings;
};

/** Collects the text blobs of all sources for source-level scans. */
export const sourceTexts = (sources: ContextSources): string => {
  return [sources.core, ...sources.modules.map((m) => m.body), ...sources.environment.map((f) => f.text)].join('\n');
};
