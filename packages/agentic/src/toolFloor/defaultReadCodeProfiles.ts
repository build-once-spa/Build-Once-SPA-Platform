import type { ToolCapability, ToolFloorProfile } from './types.ts';

/** Shared read-only capabilities granted across all task classes. */
export const READ_CAPABILITIES: readonly ToolCapability[] = ['file-read', 'code-search', 'git-read'];

/** Shared read-only tool name globs allowed across all task classes. */
export const READ_GLOBS: readonly string[] = [
  'read*',
  'grep*',
  'find*',
  'search*',
  'list*',
  '*_view',
  '*_list',
  '*_status',
  '*_diff',
];

/** Read, documentation, and unit-test tool floor profiles (`read-only-audit`, `docs-only`, `code-and-unit-test`). */
export const DEFAULT_READ_CODE_PROFILES: Pick<
  Record<'read-only-audit' | 'docs-only' | 'code-and-unit-test', ToolFloorProfile>,
  'read-only-audit' | 'docs-only' | 'code-and-unit-test'
> = {
  'read-only-audit': {
    taskClass: 'read-only-audit',
    allowedCapabilities: [...READ_CAPABILITIES, 'origin-read-probe'],
    deniedCapabilities: [
      'markdown-write',
      'source-write',
      'sandbox-build-test',
      'zone-2-pr-and-ticket',
      'origin-rollback',
      'cloud-prod-deploy',
      'zone-1-canonical-mutation',
    ],
    allowedToolGlobs: [...READ_GLOBS, 'probe*', 'curl_read*'],
    deniedToolGlobs: [
      'write*',
      'edit*',
      '*push*',
      '*merge*',
      '*deploy*',
      '*publish*',
      '*delete*',
      '*rollback*',
    ],
    parkedSkillPacks: ['aws-cli-pack', 'gcp-deploy-pack', 'ui-capture-pack', 'npm-publish-pack'],
    zone1HumanApprovalRequired: true,
  },
  'docs-only': {
    taskClass: 'docs-only',
    allowedCapabilities: [...READ_CAPABILITIES, 'markdown-write', 'doc-audit'],
    deniedCapabilities: [
      'source-write',
      'origin-rollback',
      'cloud-prod-deploy',
      'zone-1-canonical-mutation',
    ],
    allowedToolGlobs: [...READ_GLOBS, 'write_doc*', 'edit_doc*', 'audit_doc*', 'audit_link*'],
    deniedToolGlobs: [
      'aws*',
      'gcloud*',
      'firebase*',
      '*deploy*',
      '*publish*',
      '*merge*',
      '*rollback*',
    ],
    parkedSkillPacks: ['aws-cli-pack', 'gcp-deploy-pack', 'npm-publish-pack'],
    zone1HumanApprovalRequired: true,
  },
  'code-and-unit-test': {
    taskClass: 'code-and-unit-test',
    allowedCapabilities: [
      ...READ_CAPABILITIES,
      'markdown-write',
      'doc-audit',
      'source-write',
      'sandbox-build-test',
    ],
    deniedCapabilities: ['origin-rollback', 'cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [
      ...READ_GLOBS,
      'write*',
      'edit*',
      'run_test*',
      'run_lint*',
      'run_build*',
    ],
    deniedToolGlobs: ['*deploy*', '*publish*', '*merge*', '*rollback*', '*force_push*'],
    parkedSkillPacks: ['aws-cli-pack', 'gcp-deploy-pack', 'ui-capture-pack'],
    zone1HumanApprovalRequired: true,
  },
};
