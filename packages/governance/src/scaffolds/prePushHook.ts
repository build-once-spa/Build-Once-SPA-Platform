/** Renders the 3-line `.githooks/pre-push` VCS hook delegating 100% to `build-once-gov gate pre-push`. */
export const renderPrePushHook = (): string =>
  ['#!/usr/bin/env sh', 'set -eu', 'npx --no -- build-once-gov gate pre-push "$@"', ''].join('\n');
