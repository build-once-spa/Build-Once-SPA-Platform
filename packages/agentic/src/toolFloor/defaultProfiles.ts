import type { AgenticTaskClass } from '../profiles/types.ts';
import type { ToolCapability, ToolFloorProfile } from './types.ts';

const READ_CAPABILITIES: readonly ToolCapability[] = ['file-read', 'code-search', 'git-read'];
const READ_GLOBS: readonly string[] = ['read*', 'grep*', 'find*', 'search*', 'list*', '*_view', '*_list', '*_status', '*_diff'];

/** Built-in RFC-007 §3 least-privilege tool floor profiles for all six canonical task classes. */
export const DEFAULT_TOOL_FLOOR_PROFILES: Readonly<Record<AgenticTaskClass, ToolFloorProfile>> = {
  'read-only-audit': {
    taskClass: 'read-only-audit',
    allowedCapabilities: [...READ_CAPABILITIES, 'origin-read-probe'],
    deniedCapabilities: ['markdown-write', 'source-write', 'sandbox-build-test', 'zone-2-pr-and-ticket', 'origin-rollback', 'cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [...READ_GLOBS, 'probe*', 'curl_read*'],
    deniedToolGlobs: ['write*', 'edit*', '*push*', '*merge*', '*deploy*', '*publish*', '*delete*', '*rollback*'],
    parkedSkillPacks: ['aws-cli-pack', 'gcp-deploy-pack', 'ui-capture-pack', 'npm-publish-pack'],
    zone1HumanApprovalRequired: true,
  },
  'docs-only': {
    taskClass: 'docs-only',
    allowedCapabilities: [...READ_CAPABILITIES, 'markdown-write', 'doc-audit'],
    deniedCapabilities: ['source-write', 'origin-rollback', 'cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [...READ_GLOBS, 'write_doc*', 'edit_doc*', 'audit_doc*', 'audit_link*'],
    deniedToolGlobs: ['aws*', 'gcloud*', 'firebase*', '*deploy*', '*publish*', '*merge*', '*rollback*'],
    parkedSkillPacks: ['aws-cli-pack', 'gcp-deploy-pack', 'npm-publish-pack'],
    zone1HumanApprovalRequired: true,
  },
  'code-and-unit-test': {
    taskClass: 'code-and-unit-test',
    allowedCapabilities: [...READ_CAPABILITIES, 'markdown-write', 'doc-audit', 'source-write', 'sandbox-build-test'],
    deniedCapabilities: ['origin-rollback', 'cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [...READ_GLOBS, 'write*', 'edit*', 'run_test*', 'run_lint*', 'run_build*'],
    deniedToolGlobs: ['*deploy*', '*publish*', '*merge*', '*rollback*', '*force_push*'],
    parkedSkillPacks: ['aws-cli-pack', 'gcp-deploy-pack', 'ui-capture-pack'],
    zone1HumanApprovalRequired: true,
  },
  'ui-surface': {
    taskClass: 'ui-surface',
    allowedCapabilities: [...READ_CAPABILITIES, 'markdown-write', 'doc-audit', 'source-write', 'sandbox-build-test', 'headless-browser-capture'],
    deniedCapabilities: ['origin-rollback', 'cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [...READ_GLOBS, 'write*', 'edit*', 'run_*', 'browser*', 'chromium*', 'screenshot*'],
    deniedToolGlobs: ['*deploy*', '*publish*', '*merge*', '*rollback*', '*force_push*'],
    parkedSkillPacks: ['aws-cli-pack', 'gcp-deploy-pack', 'npm-publish-pack'],
    zone1HumanApprovalRequired: true,
  },
  'cloud-iam-or-ci': {
    taskClass: 'cloud-iam-or-ci',
    allowedCapabilities: [...READ_CAPABILITIES, 'markdown-write', 'doc-audit', 'source-write', 'sandbox-build-test', 'iac-dry-run', 'zone-2-pr-and-ticket'],
    deniedCapabilities: ['cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [...READ_GLOBS, 'write*', 'edit*', 'run_*', 'cdk_synth*', 'gh_pr_*', 'ticket_*'],
    deniedToolGlobs: ['*merge*', '*force_push*', '*publish*', '*prod_deploy*', '*iam_apply*'],
    parkedSkillPacks: ['ui-capture-pack'],
    zone1HumanApprovalRequired: true,
  },
  'release-or-incident': {
    taskClass: 'release-or-incident',
    allowedCapabilities: [...READ_CAPABILITIES, 'origin-read-probe', 'origin-rollback', 'zone-2-pr-and-ticket'],
    deniedCapabilities: ['cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [...READ_GLOBS, 'probe*', 'rollback*', 'origin_*', 'gh_pr_*', 'ticket_*'],
    deniedToolGlobs: ['*merge*', '*force_push*', '*publish*', '*delete_repo*'],
    parkedSkillPacks: ['ui-capture-pack'],
    zone1HumanApprovalRequired: true,
  },
};
