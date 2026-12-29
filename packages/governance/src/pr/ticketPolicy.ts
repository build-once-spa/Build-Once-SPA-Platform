import type { ChangesetInput } from '../changeset/types.ts';
import { DEFAULT_PR_POLICY } from '../config/defaults/changesetDefaults.ts';
import type { ResolvedGovernanceConfig } from '../config/types/resolved.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';

const CROSS_REPO_REF_PATTERN = /^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)+[#!]\d+$/;
const EXEMPTION_REF_KEYWORDS: readonly string[] = ['ref', 'refs', 'reference', 'references'];
const JUSTIFICATION_PATTERN = /^\s*(?:hotfix|exemption)\s+justification\s*:\s*\S.{7,}$/im;

/** Evidence proving a human-applied exemption label is narrow and tracked. */
export interface ExemptionEvidence {
  readonly refs: readonly string[];
  readonly hasJustification: boolean;
  readonly justified: boolean;
}

/** Resolution of actor, branch, and label ticket exemptions for a changeset. */
export interface TicketExemptionResolution {
  readonly reason: string | null;
  readonly invalidLabel: string | null;
}

/** Extracts GitHub (`#123`, `owner/repo#123`), GitLab (`group/sub/repo#123`, `!123`), and Jira/Linear (`PROJ-123`) closing refs. */
export const extractClosingTicketRefs = (
  body: string,
  closingKeywords: readonly string[] = DEFAULT_PR_POLICY.ticketPolicy.closingKeywords,
  allowCrossRepo = true,
): string[] => {
  if (!body || closingKeywords.length === 0) return [];

  const kwPattern = closingKeywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const refTokenPattern = '(?:[a-zA-Z0-9_.-]+(?:\\/[a-zA-Z0-9_.-]+)+[#!][0-9]+|[#!][0-9]+|[A-Z][A-Z0-9_]{1,15}-[0-9]+)';
  const regex = new RegExp(`\\b(?:${kwPattern})\\s*:?\\s*(${refTokenPattern})`, 'gi');
  const refs = new Set<string>();

  let match = regex.exec(body);
  while (match) {
    const token = match[1];
    if (token && (allowCrossRepo || !CROSS_REPO_REF_PATTERN.test(token))) {
      refs.add(token);
    }
    match = regex.exec(body);
  }

  return [...refs];
};

/** Collects `Refs #<N>` tracking refs and explicit exemption justification lines from a PR body. */
export const collectExemptionEvidence = (body: string, allowCrossRepo = true): ExemptionEvidence => {
  const refs = extractClosingTicketRefs(body, EXEMPTION_REF_KEYWORDS, allowCrossRepo);
  const hasJustification = JUSTIFICATION_PATTERN.test(body);
  return { refs, hasJustification, justified: refs.length > 0 || hasJustification };
};

/** Resolves actor/branch exemptions first, then validates human-applied exemption labels require evidence. */
export const resolveTicketExemption = (
  input: Pick<ChangesetInput, 'body' | 'labels' | 'author' | 'headBranch'>,
  ticketPolicy: ResolvedGovernanceConfig['prPolicy']['ticketPolicy'],
): TicketExemptionResolution => {
  const author = (input.author ?? '').toLowerCase();
  const matchedActor = ticketPolicy.exemptActors.find((a) => a.toLowerCase() === author);
  if (matchedActor) return { reason: `exempt actor "${matchedActor}"`, invalidLabel: null };

  if (input.headBranch && matchesGlobPatterns(input.headBranch, ticketPolicy.exemptBranches)) {
    return { reason: `exempt branch "${input.headBranch}"`, invalidLabel: null };
  }

  const labels = (input.labels ?? []).map((l) => l.toLowerCase());
  const matchedLabel = ticketPolicy.exemptLabels.find((ex) => labels.includes(ex.toLowerCase()));
  if (!matchedLabel) return { reason: null, invalidLabel: null };

  const evidence = collectExemptionEvidence(input.body, ticketPolicy.allowCrossRepo);
  if (evidence.refs.length > 0) {
    return { reason: `exempt label "${matchedLabel}" (Refs ${evidence.refs.join(', ')})`, invalidLabel: null };
  }
  if (evidence.hasJustification) {
    return { reason: `exempt label "${matchedLabel}" (explicit justification)`, invalidLabel: null };
  }

  return { reason: null, invalidLabel: matchedLabel };
};
