import {
  checkRepoQualityContract,
  renderPrPreviewComment,
  runCoverageGate,
  runRfcScore,
} from '@build-once-spa/governance';
import { runRfcLint } from '@build-once-spa/governance/lint';
import { buildDeployPlan, executeDeployPlan } from '../deployPlan.ts';
import { stampVersionManifest } from '../manifest.ts';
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
    renderPrPreviewComment,
    checkRepoQualityContract,
    runRfcLint,
    runCoverageGate,
    runRfcScore,
    ...overrides,
  };
};
