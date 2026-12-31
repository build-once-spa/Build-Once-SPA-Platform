import { runCoverageGate } from '@build-once-spa/governance/coverage-gate';
import { runRfcLint } from '@build-once-spa/governance/lint';
import {
  checkRepoQualityContract,
  renderPrPreviewComment,
} from '@build-once-spa/governance/pr';
import { runRfcScore } from '@build-once-spa/governance/rfc';
import { buildDeployPlan, executeDeployPlan } from '../deployPlan.ts';
import { stampVersionManifest } from '../manifest.ts';
import { runQualify } from '../qualify/qualifyRunner.ts';
import { stampStaticHost } from '../staticHostStamp.ts';
import type { CliServices } from '../types/dependencies.ts';
import { verifyLiveDeployment } from '../verifyDeployment.ts';

/** Builds default injectable service implementations for the deploy CLI. */
export const createServices = async (
  overrides: Partial<CliServices> = {},
): Promise<CliServices> => {
  return {
    stampVersionManifest,
    stampStaticHost,
    buildDeployPlan,
    executeDeployPlan,
    verifyLiveDeployment,
    runQualify,
    renderPrPreviewComment,
    checkRepoQualityContract,
    runRfcLint,
    runCoverageGate,
    runRfcScore,
    ...overrides,
  };
};
