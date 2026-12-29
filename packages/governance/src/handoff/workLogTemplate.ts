import { DEFAULT_WORK_LOG_CONFIG } from '../config/defaults/governanceDefaults.ts';
import type { ResolvedWorkLogConfig } from '../config/types/resolvedPolicies.ts';

/** Renders the canonical handoff/completion template for resolved workLog settings. */
export const renderHandoffArtifactTemplate = (settings: Partial<ResolvedWorkLogConfig> = {}): string => {
  const config: ResolvedWorkLogConfig = { ...DEFAULT_WORK_LOG_CONFIG, ...settings };

  const lines: string[] = [
    '## Handoff / completion report',
    '',
    '**User-Visible Channel:** Present the plan, evidence, blockers, approval questions, and the visible work-log baseline in the user-visible response (not only in tool logs, files, or HANDOFF.md writes; see RFC-004 §4.11).',
    '',
    '**Pre-Execution Plan Step Summary:** Once planning completes and before the first execution action, include a concise, semi-detailed ordered bullet list of every planned step in the user-visible gate message (targets, prerequisites, verification/stop conditions, expected outputs). No tool call, branch, code edit, or mutation may occur before the summary is shown; if the plan materially changes, post an updated summary before the next action. Trivial single-step reads are exempt; keep proportional (RFC-004 §3.3/§4.11).',
    '',
    '**Merge Queue:** No ordered merge queue required — <concrete rationale> (only for trivial single-target or genuinely order-insensitive work; technical independence alone does not exempt a multi-PR batch with overlapping files, shared cross-closing ticket, batched approvals, or post-merge tails—persist a `### Merge Queue` block with numbered linked targets, dependency rationale, prerequisites, stop conditions, post-step verification, and a plan-only fresh-approval reminder instead). When the work changes published packages (e.g., npm/Changesets release flows), include the package release/publish PR (such as `chore(release): version packages` / `changeset-release/main`) in the numbered queue as the publish approval gate even when it is auto-updated after prerequisite merges—never omit package publish/release PRs from the merge plan—and plan post-publish verification plus fresh per-action approval. Run `npx build-once-agentic context handoff --check <path> --require merge-queue` before reporting ready and include the queue/exemption plus gate result in the user-visible report.',
    '',
    '**Commands/Method:** `gh pr list --state open --json number,mergeable` — source: open PRs in target repos; computed: dependency order by base branch. Surface this in the user-visible report.',
    '**Progress/Checkpoints:**',
  ];
  if (!config.enabled) {
    lines.push('- start: read ticket scope and target repos.', '- done: all listed checks green with exact-SHA evidence.');
    return lines.join('\n') + '\n';
  }

  const scriptSuffix = config.requireScriptLinks ? ' — link to executed script ([script.py](file:///tmp/script.py)) + brief summary of its purpose' : '';

  lines.push(
    '- Checkpoint 1 - <title>:',
    '  - **Running:** `' + '<command>' + '`' + scriptSuffix,
    '  - **Why:** <brief reason>',
    '  - **Result/evidence:** <observed state>',
    '  - **Next:** <next step/blocker/approval>',
  );
  lines.push(config.verbosity === 'detailed'
    ? '- Completion end-state: detailed report with candidate PR links, changes made (file/PR links), verification evidence (commands + outcomes/metrics), executed script files (links + summaries), merge queue/exemption + persisted artifact/gate result for multi-target work, remaining approval-gated steps + open tickets/PRs, unresolved gaps.'
    : '- Completion end-state: PR links, changes, verification evidence, script links/summaries, merge queue/exemption, approvals/open tickets, gaps.');
  if (config.delimiter.length > 0) {
    lines.push('- Separate completed checkpoints with a clear `' + config.delimiter.replace(/`/g, '\\`') + '` delimiter for parseability.');
  }

  lines.push('- Start each checkpoint with `Checkpoint # - title` in the same heading style; separate completed checkpoints with a clear `' + (config.delimiter.length > 0 ? config.delimiter.replace(/`/g, '\\`') : '---') + '` delineator.');
  lines.push('- Immediately publish clickable links to candidate PRs once created, before waiting on checks, and repeat the links in subsequent status updates while waiting, so the human can follow along.');
  return lines.join('\n') + '\n';
};
