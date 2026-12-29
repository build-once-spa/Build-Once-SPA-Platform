import type { DeployPlanOptions } from '../deployPlan.ts';
import type { CreateManifestInput } from '../manifest.ts';

export const mockFactory = <T extends object>(defaults: T) => {
  return (overrides: Partial<T> = {}): T => ({
    ...defaults,
    ...overrides,
  });
};

export const mockDeployPlanOptions = (
  args: Partial<DeployPlanOptions> = {},
): DeployPlanOptions =>
  mockFactory<DeployPlanOptions>({
    mode: 'preview',
    distDir: 'dist',
    bucketName: 'sample-spa-bucket',
    prNumber: 42,
    siteUrl: 'https://preview.example.com',
    ...args,
  })(args);

export const mockManifestInput = (
  args: Partial<CreateManifestInput> = {},
): CreateManifestInput =>
  mockFactory<CreateManifestInput>({
    commitSha: 'a1b2c3d4e5f6',
    ref: 'refs/heads/main',
    appName: 'sample-spa',
    ...args,
  })(args);
