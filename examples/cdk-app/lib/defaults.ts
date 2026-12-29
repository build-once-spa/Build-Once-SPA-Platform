/** Resolved AWS CDK environment fallback values read from the app composition root. */
export interface CdkEnvConfig {
  readonly account?: string;
  readonly region: string;
}

/** Reads default AWS account and region from process environment for CDK stack synthesis. */
export const resolveCdkDefaultEnv = (
  env: Readonly<Record<string, string | undefined>> = process.env,
): CdkEnvConfig => {
  const account = env['CDK_DEFAULT_ACCOUNT']?.trim();
  const region = env['CDK_DEFAULT_REGION']?.trim() || 'us-east-1';
  return {
    ...(account ? { account } : {}),
    region,
  };
};
