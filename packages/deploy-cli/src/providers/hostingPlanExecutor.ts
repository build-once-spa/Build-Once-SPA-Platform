import { spawnSync } from 'node:child_process';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import { createAwsS3CloudFrontAdapter } from './awsS3CloudFrontAdapter.ts';
import { HOSTING_PROVIDER_ID } from './constants.ts';
import { createGcpFirebaseHostingAdapter } from './gcpFirebaseHostingAdapter.ts';
import type { HostingExecutionPlan, HostingProviderAdapter, HostingProviderId } from './types.ts';

/** Resolves a built-in `HostingProviderAdapter` by provider identifier. */
export const resolveHostingProviderAdapter = (provider: HostingProviderId): HostingProviderAdapter => {
  return provider === HOSTING_PROVIDER_ID.GCP_FIREBASE_HOSTING ? createGcpFirebaseHostingAdapter() : createAwsS3CloudFrontAdapter();
};

/** Executes every argv-safe step in a `HostingExecutionPlan` unless `dryRun` is true. */
export const executeHostingPlan = (plan: HostingExecutionPlan, options: { readonly dryRun?: boolean } = {}): void => {
  for (const step of plan.steps) {
    if (options.dryRun) continue;

    const result = spawnSync(step.command, [...step.args], { stdio: STDIO_MODE.INHERIT });
    if (result.error) throw new Error(`Failed to execute ${step.command}: ${result.error.message}`);
    if (result.status !== 0) throw new Error(`Step failed (${step.description}) with exit code ${result.status ?? 'unknown'}.`);
  }
};
