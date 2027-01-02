import { CLI_OUTPUT_FORMAT } from '@build-once-spa/contracts/cli';
import { SCAFFOLD_DEFAULTS } from '#scaffolds/core/scaffoldDefaults.ts';
import { VCS_DEFAULTS } from '#vcs/vcsDefaults.ts';

/** Default CLI output format, workspace scope, and Git ref fallbacks. */
export const CLI_DEFAULTS = Object.freeze({
  format: CLI_OUTPUT_FORMAT.JSON,
  scope: SCAFFOLD_DEFAULTS.packagesDir,
  baseRef: VCS_DEFAULTS.baseRef,
  headRef: VCS_DEFAULTS.headRef,
} as const);
