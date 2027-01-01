import type { CliResponseBody, CliResponseEnvelope } from '@build-once-spa/contracts/cli';
import type { runCoverageGate } from '@build-once-spa/governance/coverage-gate';
import type { runRfcLint } from '@build-once-spa/governance/lint';
import type {
  checkRepoQualityContract,
  renderPrPreviewComment,
} from '@build-once-spa/governance/pr';
import type { runRfcScore } from '@build-once-spa/governance/rfc';
import type { K8sNamespaceReaperClient, K8sSsaClient } from '@build-once-spa/k8s-paas';
import type { buildDeployPlan, executeDeployPlan } from '../deployPlan.ts';
import type { stampVersionManifest } from '../manifest.ts';
import type { stampStaticHost } from '../staticHostStamp.ts';
import type { runQualify } from '../qualify/qualifyRunner.ts';
import type { verifyLiveDeployment } from '../verifyDeployment.ts';

export type CliFlags = Record<string, string | boolean>;

/** Injectable domain service table supplied to CLI controllers via middleware for testability. */
export interface CliServices {
  stampVersionManifest: typeof stampVersionManifest;
  stampStaticHost: typeof stampStaticHost;
  buildDeployPlan: typeof buildDeployPlan;
  executeDeployPlan: typeof executeDeployPlan;
  verifyLiveDeployment: typeof verifyLiveDeployment;
  runQualify: typeof runQualify;
  renderPrPreviewComment: typeof renderPrPreviewComment;
  checkRepoQualityContract: typeof checkRepoQualityContract;
  runRfcLint: typeof runRfcLint;
  runCoverageGate: typeof runCoverageGate;
  runRfcScore: typeof runRfcScore;
  k8sSsaClient?: K8sSsaClient;
  k8sReaperClient?: K8sNamespaceReaperClient;
}

export type CliDependencies = CliServices;

/** Parsed CLI invocation payload before dependency injection middleware attaches services. */
export interface CliCommandEvent {
  command: string;
  flags: CliFlags;
  cwd: string;
  dependencies?: CliDependencies;
}

/** CLI invocation payload guaranteed to carry injected domain services for controller execution. */
export interface CliCommandEventWithDeps extends CliCommandEvent {
  dependencies: CliDependencies;
}

export type { CliResponseBody, CliResponseEnvelope };

export type CliMiddlewareNext = (
  event: CliCommandEvent,
) => Promise<CliResponseEnvelope>;

export type CliMiddleware = (
  event: CliCommandEvent,
  next: CliMiddlewareNext,
) => Promise<CliResponseEnvelope>;
