import { AGENTIC_DEFAULTS } from '../config/defaults.ts';
import type { AgentToolingExemption, AgentToolingFinding, AgentToolingRecord } from './types.ts';

const tokenize = (text: string): ReadonlySet<string> =>
  new Set(text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 2));

const jaccard = (a: ReadonlySet<string>, b: ReadonlySet<string>): number => {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const token of a) if (b.has(token)) shared += 1;
  return shared / (a.size + b.size - shared);
};

const checkOneExemption = (
  ex: AgentToolingExemption,
  nowMs: number,
  severity: 'error' | 'warn',
): { readonly active: boolean; readonly finding?: AgentToolingFinding } => {
  const expiryMs = Date.parse(ex.expiry);
  if (!ex.target.trim() || !ex.owner.trim() || !ex.reason.trim() || !Number.isFinite(expiryMs)) {
    return {
      active: false,
      finding: {
        code: 'INVALID_EXEMPTION', severity, targetId: ex.target || AGENTIC_DEFAULTS.unknownValue,
        message: `Exemption for "${ex.target || AGENTIC_DEFAULTS.unknownValue}" requires non-empty target, owner, reason, and ISO expiry.`,
      },
    };
  }

  if (expiryMs < nowMs) {
    return {
      active: false,
      finding: {
        code: 'EXPIRED_EXEMPTION', severity, targetId: ex.target,
        message: `Baseline exemption for "${ex.target}" (owner: ${ex.owner}) expired on ${ex.expiry}.`,
      },
    };
  }
  return { active: true };
};

/** Validates baseline exemptions, failing expired or malformed entries in enforce mode. */
export const evaluateExemptions = (
  exemptions: readonly AgentToolingExemption[],
  now: Date,
  severity: 'error' | 'warn',
): { readonly active: readonly AgentToolingExemption[]; readonly findings: AgentToolingFinding[] } => {
  const active: AgentToolingExemption[] = [];
  const findings: AgentToolingFinding[] = [];
  const nowMs = now.getTime();

  for (const ex of exemptions) {
    const res = checkOneExemption(ex, nowMs, severity);
    if (res.finding) findings.push(res.finding);
    else if (res.active) active.push(ex);
  }
  return { active, findings };
};

/** Detects duplicate or near-duplicate skill names and descriptions. */
export const checkNearDuplicateSkills = (
  skills: readonly AgentToolingRecord[],
  threshold: number,
  severity: 'error' | 'warn',
): readonly AgentToolingFinding[] => {
  const findings: AgentToolingFinding[] = [];
  for (let i = 0; i < skills.length; i += 1) {
    for (let j = i + 1; j < skills.length; j += 1) {
      const a = skills[i];
      const b = skills[j];
      if (!a || !b) continue;
      const sameNormName = a.id.replace(/[-_]/g, '') === b.id.replace(/[-_]/g, '');
      const descSim = jaccard(tokenize(a.description ?? ''), tokenize(b.description ?? ''));
      if (sameNormName || descSim >= threshold) {
        findings.push({
          code: 'NEAR_DUPLICATE_SKILL', severity, targetId: `${a.id}~${b.id}`, sourcePath: b.sourcePath,
          message: `Skills "${a.id}" and "${b.id}" appear duplicate/near-duplicate (similarity=${descSim.toFixed(2)}).`,
        });
      }
    }
  }
  return findings;
};
