import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import {
  evaluateRuleRegistry,
  loadContextSources,
  type AiContextSettings,
  type ContextRuleTier,
} from '@build-once-spa/governance/context';
import { createErr, createOk, getOptionalFlag } from '../contextControllerHelpers.ts';
import type { AgenticCliEvent, AgenticCliResponse } from '../types.ts';

const parseTierFlag = (raw?: string): ContextRuleTier | null | undefined => {
  if (raw === undefined) return undefined;
  const upper = raw.trim().toUpperCase();
  if (upper === 'MUST' || upper === 'SHOULD') return upper;
  return null;
};

/** Handles `build-once-agentic context rule list [--cue <CUE>] [--tier <MUST|SHOULD>]`. */
export const handleContextRuleList = (
  event: AgenticCliEvent,
  rootDir: string,
  settings: AiContextSettings,
  text: (v: string) => string | undefined,
): AgenticCliResponse => {
  const cueFilter = getOptionalFlag(event.flags, 'cue')?.trim().toUpperCase();
  const tierFilter = parseTierFlag(getOptionalFlag(event.flags, 'tier'));
  if (tierFilter === null) {
    return createErr('Invalid --tier value; expected MUST or SHOULD.', HTTP_STATUS.BAD_REQUEST, 2);
  }

  const sources = loadContextSources(rootDir, settings);
  if (!sources) {
    return createErr('No .ai/core.md found; run `build-once-agentic context init` first.', HTTP_STATUS.BAD_REQUEST, 2);
  }

  const { registry, findings } = evaluateRuleRegistry(sources, settings.rules);
  if (!registry) {
    return createErr('Rule registry invalid or missing.', HTTP_STATUS.UNPROCESSABLE_ENTITY, 1, { findings });
  }

  const rules = registry.rules
    .filter((rule) => (cueFilter ? rule.cues.some((c) => c.toUpperCase() === cueFilter) : true))
    .filter((rule) => (tierFilter !== undefined ? rule.tier === tierFilter : true))
    .sort((a, b) => a.id.localeCompare(b.id));

  const lines = rules.map((r) => `- ${r.id} (${r.tier}; cues: ${r.cues.join(', ')}) — ${r.title}`);
  const summary = lines.length > 0 ? lines.join('\n') : 'No matching rules found.';

  return createOk('Context rule list', { count: rules.length, rules }, text(summary));
};
