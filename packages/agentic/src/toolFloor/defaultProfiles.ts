import type { AgenticTaskClass } from '../profiles/types.ts';
import { DEFAULT_READ_CODE_PROFILES, READ_CAPABILITIES, READ_GLOBS } from './defaultReadCodeProfiles.ts';
import type { ToolFloorProfile } from './types.ts';

/** Built-in RFC-007 §3 least-privilege tool floor profiles for all six canonical task classes. */
export const DEFAULT_TOOL_FLOOR_PROFILES: Readonly<Record<AgenticTaskClass, ToolFloorProfile>> = {
  ...DEFAULT_READ_CODE_PROFILES,
  'ui-surface': {
    taskClass: 'ui-surface',
    allowedCapabilities: [
      ...READ_CAPABILITIES,
      'markdown-write',
      'doc-audit',
      'source-write',
      'sandbox-build-test',
      'headless-browser-capture',
    ],
    deniedCapabilities: ['origin-rollback', 'cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [
      ...READ_GLOBS,
      'write*',
      'edit*',
      'run_*',
      'browser*',
      'chromium*',
      'screenshot*',
    ],
    deniedToolGlobs: ['*deploy*', '*publish*', '*merge*', '*rollback*', '*force_push*'],
    parkedSkillPacks: ['aws-cli-pack', 'gcp-deploy-pack', 'npm-publish-pack'],
    zone1HumanApprovalRequired: true,
  },
  'cloud-iam-or-ci': {
    taskClass: 'cloud-iam-or-ci',
    allowedCapabilities: [
      ...READ_CAPABILITIES,
      'markdown-write',
      'doc-audit',
      'source-write',
      'sandbox-build-test',
      'iac-dry-run',
      'zone-2-pr-and-ticket',
    ],
    deniedCapabilities: ['cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [
      ...READ_GLOBS,
      'write*',
      'edit*',
      'run_*',
      'cdk_synth*',
      'gh_pr_*',
      'ticket_*',
    ],
    deniedToolGlobs: ['*merge*', '*force_push*', '*publish*', '*prod_deploy*', '*iam_apply*'],
    parkedSkillPacks: ['ui-capture-pack'],
    zone1HumanApprovalRequired: true,
  },
  'release-or-incident': {
    taskClass: 'release-or-incident',
    allowedCapabilities: [
      ...READ_CAPABILITIES,
      'origin-read-probe',
      'origin-rollback',
      'zone-2-pr-and-ticket',
    ],
    deniedCapabilities: ['cloud-prod-deploy', 'zone-1-canonical-mutation'],
    allowedToolGlobs: [
      ...READ_GLOBS,
      'probe*',
      'rollback*',
      'origin_*',
      'gh_pr_*',
      'ticket_*',
    ],
    deniedToolGlobs: ['*merge*', '*force_push*', '*publish*', '*delete_repo*'],
    parkedSkillPacks: ['ui-capture-pack'],
    zone1HumanApprovalRequired: true,
  },
};
