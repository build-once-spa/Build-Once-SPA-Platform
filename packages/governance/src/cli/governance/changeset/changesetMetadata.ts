import fs from 'node:fs';
import path from 'node:path';
import type { ChangesetInput } from '#changeset/index.ts';
import { getCsvFlag, getOptionalFlag } from '#cli/core/flagUtils.ts';
import { GOV_CLI_FLAG } from '#cli/core/govCliFlagEnums.ts';
import type { GovernanceCliEvent } from '#cli/core/types.ts';

/** Supported changeset provider identifiers for `check-changeset`. */
export const CHANGESET_PROVIDER = Object.freeze({
  GITLAB_MR: 'gitlab-mr',
  GITHUB_PR: 'github-pr',
  LOCAL_GIT: 'local-git',
} as const);

/** Reads inline CLI flags and fallback env vars into a `ChangesetInput` payload. */
export const readInlineMetadata = (event: GovernanceCliEvent, rootDir: string): ChangesetInput => {
  const bodyFile = getOptionalFlag(event.flags, GOV_CLI_FLAG.BODY_FILE);
  const body = bodyFile
    ? fs.readFileSync(path.resolve(rootDir, bodyFile), 'utf8')
    : (getOptionalFlag(event.flags, GOV_CLI_FLAG.BODY)
      ?? event.services.resolveEnv('CHANGESET_BODY')
      ?? event.services.resolveEnv('CI_MERGE_REQUEST_DESCRIPTION')
      ?? event.services.resolveEnv('PR_BODY')
      ?? '');

  const title = getOptionalFlag(event.flags, GOV_CLI_FLAG.TITLE)
    ?? event.services.resolveEnv('CHANGESET_TITLE')
    ?? event.services.resolveEnv('CI_MERGE_REQUEST_TITLE')
    ?? event.services.resolveEnv('PR_TITLE')
    ?? '';

  const author = getOptionalFlag(event.flags, GOV_CLI_FLAG.AUTHOR)
    ?? event.services.resolveEnv('CHANGESET_AUTHOR')
    ?? event.services.resolveEnv('GITLAB_USER_LOGIN')
    ?? event.services.resolveEnv('PR_AUTHOR');

  const headBranch = getOptionalFlag(event.flags, GOV_CLI_FLAG.HEAD_BRANCH)
    ?? event.services.resolveEnv('CHANGESET_HEAD_BRANCH')
    ?? event.services.resolveEnv('CI_MERGE_REQUEST_SOURCE_BRANCH_NAME')
    ?? event.services.resolveEnv('PR_HEAD_BRANCH');

  return {
    title, body,
    ...(author === undefined ? {} : { author }),
    ...(headBranch === undefined ? {} : { headBranch }),
    labels: getCsvFlag(event.flags, GOV_CLI_FLAG.LABELS) ?? [],
  };
};
