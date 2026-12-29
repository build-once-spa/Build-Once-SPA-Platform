import { defineGovernanceConfig } from '@build-once-spa/governance/config';

export default defineGovernanceConfig({
  presets: ['rfc-001', 'spa-app'],
  lint: {
    skipDirs: ['node_modules', 'dist', '.git'],
    strictHygiene: { mode: 'enforce' },
    functions: { mode: 'enforce', strictness: 1.0 },
  },
});
