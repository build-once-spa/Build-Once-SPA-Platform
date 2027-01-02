import { POLICY_VERDICT } from '#agentic/constants/policyVerdicts';
import type { PreToolUseRequest, PreToolUseRule, PreToolUseRuleOutcome } from './types.ts';

/** Labels that record a human-only decision and must never be added or removed by an agent. */
export const HUMAN_ONLY_LABELS: readonly string[] = Object.freeze([
  'chore:large-diff-approved',
  'chore:no-ticket',
  'hotfix',
]);

const SEGMENT_SPLIT = /&&|\|\||;|\||\n/;
const PROTECTED_PUSH = /(?:^|[\s:+])(?:refs\/heads\/)?(?:main|master|release\/[^\s]+)(?:\s|$)/i;
const RELEASE_TAG_PUSH = /(?:^|[\s:+])(?:refs\/tags\/)?v\d+(?:\.\d+)*(?:\S*)?(?:\s|$)/i;
const PUSH_ALL = /(?:^|\s)(?:--all|--mirror|--tags|--follow-tags)(?:\s|$)/i;
const REMOTE_MUTATOR = /\b(gh|glab|hub|curl|wget)\b|api\.github\.com/i;
const READ_ONLY_GH = /^\s*gh\s+(pr|issue)\s+(view|list|checks|diff|status)\b|^\s*gh\s+search\b/i;
const VCS_PUSH_RE = /\b(?:git\s+push|jj\s+git\s+push|hg\s+push)\b/i;
const NO_VERIFY_RE = /\b(?:git\s+(?:commit|push))\b[^\n]*(?:--no-verify|\s-n(?:\s|$))/i;
const RAW_PR_CREATE_RE = /\b(?:gh\s+pr\s+create|glab\s+mr\s+create|hub\s+pull-request)\b/i;
const GOV_GATE_RE = /\b(?:npx\s+)?build-once-gov\s+gate\b/i;

const ZONE1_PATTERNS: readonly { readonly pattern: RegExp; readonly action: string }[] = [
  { pattern: /\bgh\s+pr\s+merge\b/i, action: 'merging a pull request' },
  { pattern: /\bpulls\/\d+\/merge\b/i, action: 'merging a pull request via API' },
  { pattern: /\b(?:npm|pnpm|yarn|bun)\s+publish\b/i, action: 'publishing a package' },
  { pattern: /\bgh\s+release\s+create\b/i, action: 'creating a GitHub Release' },
  { pattern: /\bgh\s+workflow\s+run\b[^\n]*(?:deploy|publish|release)/i, action: 'dispatching a deploy/publish workflow' },
  {
    pattern: /\b(?:firebase\s+deploy|cdk\s+deploy|sam\s+deploy|serverless\s+deploy|netlify\s+deploy|vercel\s+(?:deploy|--prod)|wrangler\s+(?:deploy|publish)|deploy-cli\s+deploy|aws\s+cloudformation\s+(?:deploy|create-stack|update-stack)|gcloud\s+[^\n]*\bdeploy\b|(?:npm|pnpm|yarn)\s+run\s+deploy)\b/i,
    action: 'deploying live infrastructure',
  },
  { pattern: /\bgh\s+repo\s+(?:create|edit)\b/i, action: 'creating or mutating a repository' },
  { pattern: /\bgh\s+gist\s+create\b[^\n]*(?:\s-p(?:\s|$)|\s--public(?:\s|$))/i, action: 'creating a public Gist' },
  { pattern: /\b(?:node\s+scripts\/install\.ts|npm\s+run\s+install:local)\b(?![^\n]*--dry-run)/i, action: 'installing local hooks/adapters' },
];

const deny = (ruleId: string, code: string, reason: string): PreToolUseRuleOutcome => ({
  decision: POLICY_VERDICT.DENY,
  code,
  reason,
  ruleId,
});
const warn = (ruleId: string, code: string, reason: string): PreToolUseRuleOutcome => ({
  decision: 'warn',
  code,
  reason,
  ruleId,
});

/** Denies `--no-verify`, unverified VCS pushes, and flags raw forge PR/MR creation without pre-submit validation. */
export const prepushAndPrGateRule: PreToolUseRule = {
  id: 'prepush-and-pr-gate',
  description: 'Enforces pre-push verification parity and blocks --no-verify or unvalidated forge PR/MR creation.',
  evaluate: (request: PreToolUseRequest): PreToolUseRuleOutcome | null => {
    if (request.event.kind !== 'shell') return null;

    for (const segment of request.event.command.split(SEGMENT_SPLIT)) {
      if (NO_VERIFY_RE.test(segment)) {
        return deny('prepush-and-pr-gate', 'NO_VERIFY_FORBIDDEN', 'Denied: --no-verify is forbidden on git commit and git push.');
      }

      if (VCS_PUSH_RE.test(segment)) {
        const tree = request.verifiedTree;
        const verified = (tree !== undefined && tree.exists && tree.matchesActiveTree) || tree?.delegatedToGovGate === true || GOV_GATE_RE.test(request.event.command);
        if (!verified) {
          return deny('prepush-and-pr-gate', 'UNVERIFIED_VCS_PUSH', 'Denied VCS push: .build-once/verified-tree.json missing or mismatched; run build-once-gov gate first.');
        }
      }

      if (RAW_PR_CREATE_RE.test(segment) && request.verifiedTree?.preSubmitValidated !== true) {
        return warn('prepush-and-pr-gate', 'UNVALIDATED_PR_CREATE', 'Raw forge PR/MR creation without pre-submit validation; ensure PR template and Operational Readiness Checklist are included.');
      }
    }

    return null;
  },
};

/** Denies Zone 1 external mutations (`RFC-004 §3.3`) unless stopped at the human approval boundary. */
export const zone1ApprovalGateRule: PreToolUseRule = {
  id: 'zone1-approval-gate',
  description: 'Blocks Zone 1 external mutations (merges, publishes, releases, protected pushes) at the approval boundary.',
  evaluate: (request: PreToolUseRequest): PreToolUseRuleOutcome | null => {
    if (request.event.kind === 'remote_vcs' && [
      'merge_pr',
      'push_protected',
      'release_create',
      'repo_mutate',
    ].includes(request.event.action)) {
      return deny('zone1-approval-gate', 'ZONE1_APPROVAL_REQUIRED', `Zone 1 action blocked (${request.event.action}). Requires explicit user approval.`);
    }

    if (request.event.kind !== 'shell') return null;

    for (const segment of request.event.command.split(SEGMENT_SPLIT)) {
      if (/\bgit\s+push\b/i.test(segment)) {
        const args = segment.replace(/^.*?\bgit\s+push\b/i, ' ');
        if (PUSH_ALL.test(args) || PROTECTED_PUSH.test(args) || RELEASE_TAG_PUSH.test(args)) {
          return deny('zone1-approval-gate', 'ZONE1_APPROVAL_REQUIRED', 'Zone 1 action blocked (protected branch, release tag, or --all push). Requires explicit user approval.');
        }
      }

      const matched = ZONE1_PATTERNS.find((entry) => entry.pattern.test(segment));
      if (matched) return deny('zone1-approval-gate', 'ZONE1_APPROVAL_REQUIRED', `Zone 1 action blocked (${matched.action}). Requires explicit user approval.`);
    }

    return null;
  },
};

/** Denies agent commands or remote VCS actions that mutate human-only approval labels. */
export const humanOnlyLabelsRule: PreToolUseRule = {
  id: 'human-only-labels',
  description: 'Blocks adding or removing human-only approval/exemption labels via remote mutators.',
  evaluate: (request: PreToolUseRequest): PreToolUseRuleOutcome | null => {
    if (request.event.kind === 'remote_vcs' && request.event.labels) {
      const label = request.event.labels.find((item) => HUMAN_ONLY_LABELS.some((restricted) => restricted.toLowerCase() === item.toLowerCase()));
      if (label !== undefined) {
        return deny('human-only-labels', 'HUMAN_ONLY_LABEL_FORBIDDEN', `\`${label}\` is a human-only approval/exemption label (Zone 1).`);
      }
    }

    if (request.event.kind !== 'shell') return null;

    for (const segment of request.event.command.split(SEGMENT_SPLIT)) {
      const label = HUMAN_ONLY_LABELS.find((item) => segment.toLowerCase().includes(item.toLowerCase()));
      if (label === undefined || !REMOTE_MUTATOR.test(segment) || READ_ONLY_GH.test(segment)) continue;
      return deny('human-only-labels', 'HUMAN_ONLY_LABEL_FORBIDDEN', `\`${label}\` is a human-only approval/exemption label (Zone 1).`);
    }

    return null;
  },
};
