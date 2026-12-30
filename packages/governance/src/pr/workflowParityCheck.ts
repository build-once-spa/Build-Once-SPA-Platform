import type { ChangesetFileDiff, ChangesetFinding } from '../changeset/types.ts';

const WORKFLOW_PATH_RE = /^\.github\/workflows\/[^/]+\.ya?ml$/;
const TOP_LEVEL_KEY_RE = /^([a-zA-Z0-9_-]+):/;
const JOB_ID_KEY_RE = /^  ([a-zA-Z0-9_-]+):\s*(?:#.*)?$/;
const JOB_NAME_RE = /^    name:\s*(.+?)\s*(?:#.*)?$/;

const NON_JOB_TWO_SPACE_KEYS = new Set([
  'push',
  'pull_request',
  'pull_request_target',
  'workflow_dispatch',
  'workflow_call',
  'schedule',
  'merge_group',
  'release',
  'issues',
  'issue_comment',
  'branches',
  'branches-ignore',
  'paths',
  'paths-ignore',
  'types',
  'tags',
  'inputs',
  'outputs',
  'secrets',
  'group',
  'cancel-in-progress',
  'contents',
  'pull-requests',
  'checks',
  'actions',
  'packages',
  'id-token',
  'statuses',
  'pages',
  'shell',
  'working-directory',
]);

const stripQuotes = (value: string): string => {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
    || (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
};

const extractAffectedChecks = (patch: string): string[] => {
  const affected = new Set<string>();
  let inJobsSection = false;

  for (const rawLine of patch.split(/\r?\n/)) {
    if (rawLine.startsWith('+++ ') || rawLine.startsWith('--- ') || rawLine.startsWith('@@')) {
      continue;
    }

    const prefix = rawLine[0];
    const isChanged = prefix === '+' || prefix === '-';
    const content = (prefix === '+' || prefix === '-' || prefix === ' ') ? rawLine.slice(1) : rawLine;

    const topMatch = TOP_LEVEL_KEY_RE.exec(content);
    if (topMatch) {
      inJobsSection = topMatch[1] === 'jobs';
      continue;
    }

    if (!isChanged) continue;

    const jobMatch = JOB_ID_KEY_RE.exec(content);
    if (jobMatch) {
      const jobId = jobMatch[1];
      if (jobId && (inJobsSection || !NON_JOB_TWO_SPACE_KEYS.has(jobId))) {
        affected.add(`jobs.${jobId}`);
      }
      continue;
    }

    const nameMatch = JOB_NAME_RE.exec(content);
    if (nameMatch) {
      const rawName = nameMatch[1];
      if (rawName) {
        const checkName = stripQuotes(rawName);
        if (checkName.length > 0) {
          affected.add(`name:"${checkName}"`);
        }
      }
    }
  }

  return [...affected];
};

/**
 * Detects `.github/workflows/*.yml` changes that add, rename, or remove `jobs.<id>` or `jobs.<id>.name`
 * and emits non-blocking warnings so GitHub Rulesets do not silently deadlock merges.
 */
export const detectWorkflowRulesetParityWarnings = (
  changedFiles: readonly ChangesetFileDiff[],
): ChangesetFinding[] => {
  const findings: ChangesetFinding[] = [];

  for (const file of changedFiles) {
    if (!WORKFLOW_PATH_RE.test(file.path) || !file.patch) continue;

    const affected = extractAffectedChecks(file.patch);
    if (affected.length === 0) continue;

    findings.push({
      code: 'WORKFLOW_RULESET_PARITY_WARN',
      severity: 'warn',
      message: `Workflow "${file.path}" modifies job/check definitions (${affected.join(', ')}). Verify GitHub Ruleset required status checks match these check names so merges do not silently deadlock.`,
    });
  }

  return findings;
};
