import {
  defineGovernanceConfig,
  type AiContextConfig,
  type GovernanceConfig,
} from '@build-once-spa/governance/config';
import type { AiContextComposeConfig } from '../compose/types.ts';
import { SubagentConfigError } from '../subagents/readSubagentConfig.ts';
import { validateSubagentsConfig } from '../subagents/subagentConfig.ts';
import type { DelegationPolicyConfig, SubagentConfigEntry } from '../subagents/types/config.ts';

/** Extended `aiContext` configuration adding `@build-once-spa/agentic` compose settings. */
export interface AgenticAiContextConfig extends AiContextConfig {
  readonly compose?: AiContextComposeConfig;
}

/** Agentic-aware configuration schema accepted by `defineAgenticConfig`. */
export type AgenticGovernanceConfig = Omit<GovernanceConfig, 'aiContext'> & {
  readonly aiContext?: AgenticAiContextConfig;
  readonly subagents?: Readonly<Record<string, SubagentConfigEntry>>;
  readonly delegation?: DelegationPolicyConfig;
};

/**
Identity helper providing type-safe autocomplete and subagent/delegation validation for `build-once-spa.config.ts`.
*/
export const defineAgenticConfig = (config: AgenticGovernanceConfig): GovernanceConfig => {
  if (config.subagents !== undefined || config.delegation !== undefined) {
    const validation = validateSubagentsConfig(config.subagents, config.delegation);
    if (!validation.ok) {
      throw new SubagentConfigError(validation.issues.map((i) => i.message).join('; '));
    }
  }
  return defineGovernanceConfig(config);
};
