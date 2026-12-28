import {
  defineGovernanceConfig,
  type GovernanceConfig,
} from '@build-once-spa/governance/config';

/**
Identity helper providing type-safe autocomplete for `build-once-spa.config.ts` agentic sections.
*/
export function defineAgenticConfig(config: GovernanceConfig): GovernanceConfig {
  return defineGovernanceConfig(config);
}
