import { formatContextHooksReport, validateContextHooks } from '@build-once-spa/governance/context';
import type { ContextHooksSettings } from '../context/types.ts';
import { createErr, createOk } from './contextControllerHelpers.ts';
import type { AgenticCliResponse } from './types.ts';

/** Handles `context check-hooks` with deterministic exit codes (0 clean, 1 problems, 2 config error). */
export const handleContextHooksCommand = (
  rootDir: string,
  hooksSettings: ContextHooksSettings | null,
  text: (value: string) => string | undefined,
): AgenticCliResponse => {
  if (hooksSettings === null || (hooksSettings.git === null && hooksSettings.agents.length === 0)) {
    return createErr('aiContext.hooks not configured; add { git, agents }.', 400, 2);
  }

  const hooks = validateContextHooks(rootDir, hooksSettings);
  const raw = text(formatContextHooksReport(hooks));
  if (hooks.ok) return createOk('Hook validation passed', hooks, raw);

  const failure = createErr('Hook validation failed', 422, 1, hooks);
  return raw === undefined ? failure : { ...failure, rawText: raw };
};
