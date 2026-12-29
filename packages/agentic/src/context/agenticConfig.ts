import {
  defineGovernanceConfig,
  type AiContextConfig,
  type GovernanceConfig,
} from '@build-once-spa/governance/config';
import type { AiContextComposeConfig } from '../compose/types.ts';

/** Extended `aiContext` configuration adding `@build-once-spa/agentic` compose settings. */
export interface AgenticAiContextConfig extends AiContextConfig {
  readonly compose?: AiContextComposeConfig;
}

/** Agentic-aware configuration schema accepted by `defineAgenticConfig`. */
export type AgenticGovernanceConfig = Omit<GovernanceConfig, 'aiContext'> & {
  readonly aiContext?: AgenticAiContextConfig;
};

/**
Identity helper providing type-safe autocomplete for `build-once-spa.config.ts` agentic sections.
*/
export const defineAgenticConfig = (config: AgenticGovernanceConfig): GovernanceConfig => {
  return defineGovernanceConfig(config);
};
