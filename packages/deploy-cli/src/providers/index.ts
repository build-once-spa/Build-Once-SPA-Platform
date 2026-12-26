import { spawnSync } from 'node:child_process';
import { createAwsS3CloudFrontAdapter } from './awsS3CloudFrontAdapter.ts';
import { createGcpFirebaseHostingAdapter } from './gcpFirebaseHostingAdapter.ts';
import type { HostingExecutionPlan, HostingProviderAdapter, HostingProviderId } from './hostingTypes.ts';

export { createAwsS3CloudFrontAdapter } from './awsS3CloudFrontAdapter.ts';
export { createFirebaseHostingRestClient, evaluateFirebaseSparkQuotas } from './firebaseRestClient.ts';
export type {
  EnsurePreviewChannelOptions,
  EnsurePreviewChannelResult,
  FirebasePreviewChannelInfo,
  FirebaseRestClientOptions,
  HostingFetchLike,
  StaticUploadFile,
} from './firebaseRestClient.ts';
export { ensureFirebaseHostingSite } from './firebaseSiteProvisioner.ts';
export type { EnsureFirebaseSiteOptions, EnsureFirebaseSiteResult } from './firebaseSiteProvisioner.ts';
export { createGcpFirebaseHostingAdapter } from './gcpFirebaseHostingAdapter.ts';
export {
  isAgenticKillSwitchActive,
  openAutoRevertPullRequest,
  resolveLastLiveVerifiedSha,
} from './rollbackOrchestrator.ts';
export type {
  AutoRevertPrResult,
  LastVerifiedShaResult,
  OpenAutoRevertPrOptions,
  ResolveLastVerifiedOptions,
} from './rollbackOrchestrator.ts';
export { FIREBASE_SPARK_QUOTAS, HOSTING_PROVIDERS, isHostingProviderId } from './hostingTypes.ts';
export type {
  HostingExecutionPlan, HostingPreviewCleanupSpec, HostingPreviewSpec, HostingProviderAdapter,
  HostingProviderId, HostingReleaseSpec, HostingRollbackSpec, ProviderCommandStep, SparkQuotaEvaluation,
} from './hostingTypes.ts';

/** Resolves a built-in `HostingProviderAdapter` by provider identifier. */
export function resolveHostingProviderAdapter(provider: HostingProviderId): HostingProviderAdapter {
  return provider === 'gcp-firebase-hosting' ? createGcpFirebaseHostingAdapter() : createAwsS3CloudFrontAdapter();
}

/** Executes every argv-safe step in a `HostingExecutionPlan` unless `dryRun` is true. */
export function executeHostingPlan(plan: HostingExecutionPlan, options: { readonly dryRun?: boolean } = {}): void {
  for (const step of plan.steps) {
    if (options.dryRun) continue;

    const result = spawnSync(step.command, [...step.args], { stdio: 'inherit' });
    if (result.error) throw new Error(`Failed to execute ${step.command}: ${result.error.message}`);
    if (result.status !== 0) throw new Error(`Step failed (${step.description}) with exit code ${result.status ?? 'unknown'}.`);
  }
}
