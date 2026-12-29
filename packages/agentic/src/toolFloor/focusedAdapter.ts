import { renderContextBody, renderForKind } from '@build-once-spa/governance/context';
import type { ContextSources, RfcPin } from '../context/types.ts';
import { evaluateContextProfile } from '../profiles/contextProfiles.ts';
import type { AgenticTaskClass, ContextProfileOverrides, EvaluatedContextProfile } from '../profiles/types.ts';
import { resolveToolFloorProfile } from './toolFloorPolicy.ts';
import type { ToolFloorOverrides, ToolFloorProfile } from './types.ts';

/** Inputs for generating a focused, task-class-scoped vendor adapter with an embedded tool floor. */
export interface RenderFocusedTaskAdapterInput {
  readonly kind: string;
  readonly sources: ContextSources;
  readonly pin: RfcPin;
  readonly taskClass: AgenticTaskClass;
  readonly profileOverrides?: ContextProfileOverrides;
  readonly toolFloorOverrides?: ToolFloorOverrides;
}

/** Generated focused adapter payload paired with its measured context profile and active tool floor. */
export interface RenderedFocusedTaskAdapter {
  readonly content: string;
  readonly profile: EvaluatedContextProfile;
  readonly toolFloor: ToolFloorProfile;
}

/** Renders the deterministic RFC-007 §3 least-privilege tool-floor Markdown block for generated adapters. */
export const renderToolFloorAdapterSection = (
  taskClass: AgenticTaskClass,
  overrides?: ToolFloorOverrides,
): string => {
  const floor = resolveToolFloorProfile(taskClass, overrides);

  return [
    `## Least-Privilege Tool Floor (\`${taskClass}\`)`,
    '',
    `<!-- tool-floor: taskClass=${taskClass} -->`,
    `- **Allowed capabilities:** ${floor.allowedCapabilities.map((c) => `\`${c}\``).join(', ')}`,
    `- **Allowed tool globs:** ${floor.allowedToolGlobs.map((g) => `\`${g}\``).join(', ')}`,
    `- **Denied tool globs:** ${floor.deniedToolGlobs.map((g) => `\`${g}\``).join(', ')}`,
    `- **Parked skill packs:** ${floor.parkedSkillPacks.length > 0 ? floor.parkedSkillPacks.map((s) => `\`${s}\``).join(', ') : 'none'}`,
    '- **Zone 1 gate (`RFC-007 §3.3`):** Canonical public mutations always require explicit human approval.',
    '',
  ].join('\n');
};

/** Renders a task-class-scoped vendor adapter containing only selected L2 modules and its tool-floor allowlist. */
export const renderFocusedTaskAdapter = (input: RenderFocusedTaskAdapterInput): RenderedFocusedTaskAdapter => {
  const fullL0Bytes = Buffer.byteLength(renderForKind(input.kind, renderContextBody(input.sources, input.pin)), 'utf8');
  const profile = evaluateContextProfile(input.taskClass, input.sources, fullL0Bytes, input.profileOverrides);
  const selectedSet = new Set(profile.selectedModules);
  const toolFloor = resolveToolFloorProfile(input.taskClass, input.toolFloorOverrides);

  const filteredSources: ContextSources = {
    core: input.sources.core,
    modules: input.sources.modules.filter((m) => selectedSet.has(m.name)),
    environment: profile.environmentBytes > 0 ? input.sources.environment : [],
  };

  const baseBody = renderContextBody(filteredSources, input.pin);
  const toolFloorSection = renderToolFloorAdapterSection(input.taskClass, input.toolFloorOverrides);
  const content = renderForKind(input.kind, `${baseBody.trimEnd()}\n\n${toolFloorSection}`);

  return { content, profile, toolFloor };
};
