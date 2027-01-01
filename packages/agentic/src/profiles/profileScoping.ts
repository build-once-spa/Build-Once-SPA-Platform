import { renderContextBody, renderForKind } from '@build-once-spa/governance/context';
import type { AiContextSettings, ContextSources, RfcPin } from '../context/types.ts';
import { filterMcpToolsForTaskClass } from '../toolFloor/toolFloorPolicy.ts';
import type { FilteredMcpToolsResult, McpToolDescriptor, ToolFloorOverrides } from '../toolFloor/types.ts';
import { CONTEXT_PROFILE_DEFAULTS } from './constants.ts';
import { evaluateContextProfile, resolveContextProfileSpec } from './contextProfiles.ts';
import type { AgenticTaskClass, ContextProfileOverrides, EvaluatedContextProfile } from './types.ts';

/** Scoped `.ai/` sources filtered to only modules and environment facts allowed by `taskClass`. */
export interface ScopedContextSourcesResult {
  readonly taskClass: AgenticTaskClass;
  readonly scopedSources: ContextSources;
  readonly profile: EvaluatedContextProfile;
}

/** Combined task-profile L0 context and MCP `toolFloor` manifest for an `AgenticTaskClass`. */
export interface ScopedContextAndToolManifest {
  readonly taskClass: AgenticTaskClass;
  readonly kind: string;
  readonly profile: EvaluatedContextProfile;
  readonly scopedL0Bytes: number;
  readonly estActiveTokens: number;
  readonly renderedL0: string;
  readonly toolFloor: FilteredMcpToolsResult;
}

/** Filters `ContextSources` to only modules and environment facts permitted by the active `AgenticTaskClass` profile. */
export const scopeContextSourcesForProfile = (
  sources: ContextSources,
  taskClass: AgenticTaskClass,
  l0Bytes: number,
  overrides?: ContextProfileOverrides,
): ScopedContextSourcesResult => {
  const spec = resolveContextProfileSpec(taskClass, overrides);
  const profile = evaluateContextProfile(taskClass, sources, l0Bytes, overrides);
  const selectedSet = new Set(profile.selectedModules);

  const scopedSources: ContextSources = {
    ...sources,
    modules: sources.modules.filter((mod) => selectedSet.has(mod.name)),
    environment: spec.includeEnvironment ? sources.environment : [],
  };

  return { taskClass, scopedSources, profile };
};

/** Emits a deterministic task-profile-scoped L0 adapter payload paired with its MCP `toolFloor` allowlist. */
export const buildScopedContextAndToolManifest = (input: {
  readonly taskClass: AgenticTaskClass;
  readonly sources: ContextSources;
  readonly pin: RfcPin;
  readonly tools: readonly McpToolDescriptor[];
  readonly kind?: string;
  readonly rules?: AiContextSettings['rules'];
  readonly profileOverrides?: ContextProfileOverrides;
  readonly toolFloorOverrides?: ToolFloorOverrides;
  readonly killSwitchActive?: boolean;
}): ScopedContextAndToolManifest => {
  const kind = input.kind ?? CONTEXT_PROFILE_DEFAULTS.ADAPTER_KIND;
  const baseL0 = Buffer.byteLength(renderForKind(kind, renderContextBody(input.sources, input.pin, input.rules)), 'utf8');
  const { scopedSources, profile } = scopeContextSourcesForProfile(
    input.sources,
    input.taskClass,
    baseL0,
    input.profileOverrides,
  );

  const renderedL0 = renderForKind(kind, renderContextBody(scopedSources, input.pin, input.rules));
  const scopedL0Bytes = Buffer.byteLength(renderedL0, 'utf8');
  const toolFloor = filterMcpToolsForTaskClass(input.tools, input.taskClass, {
    ...(input.toolFloorOverrides === undefined ? {} : { overrides: input.toolFloorOverrides }),
    ...(input.killSwitchActive === undefined ? {} : { killSwitchActive: input.killSwitchActive }),
  });

  return {
    taskClass: input.taskClass,
    kind,
    profile,
    scopedL0Bytes,
    estActiveTokens: Math.ceil(scopedL0Bytes / 4),
    renderedL0,
    toolFloor,
  };
};
