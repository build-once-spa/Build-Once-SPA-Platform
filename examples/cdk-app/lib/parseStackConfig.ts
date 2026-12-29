import type {
  BuildOnceSpaConstructProps,
  CanaryRoutingConfig,
  CustomDomainConfig,
  PreviewAccessControlConfig,
} from '@build-once-spa/cdk-spa-preview';

/** Raw CDK CLI `-c key=value` context inputs parsed into typed SPA construct properties. */
export interface StackContextInput {
  appName?: string;
  env?: string;
  previewRetentionDays?: string | number;
  domainName?: string;
  hostedZoneId?: string;
  zoneName?: string;
  certificateArn?: string;
  previewToken?: string;
  allowedPreviewIps?: string;
  canaryReleasePath?: string;
  canaryRolloutPct?: string | number;
}

const parseCsvList = (raw?: string): string[] => {
  if (!raw) return [];
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
};

const parseOptionalNumber = (
  raw: string | number | undefined,
  fallback?: number,
): number | undefined => {
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * Translates CLI `-c key=value` CDK context inputs into typed
 * `BuildOnceSpaConstructProps` with safe defaults and validation.
 */
export const parseStackConfig = (
  input: StackContextInput = {},
): BuildOnceSpaConstructProps => {
  const appName = (input.appName || 'build-once-spa').trim();
  const environment = (input.env || 'dev').trim();
  const previewRetentionDays = parseOptionalNumber(
    input.previewRetentionDays,
    14,
  );

  let domain: CustomDomainConfig | undefined;
  if (input.domainName) {
    if (!input.hostedZoneId || !input.zoneName) {
      throw new Error(
        'Custom domain requires domainName, hostedZoneId, and zoneName together.',
      );
    }
    domain = {
      domainName: input.domainName.trim(),
      hostedZoneId: input.hostedZoneId.trim(),
      zoneName: input.zoneName.trim(),
      ...(input.certificateArn
        ? { certificateArn: input.certificateArn.trim() }
        : {}),
    };
  }

  const allowedTokens = parseCsvList(input.previewToken);
  const allowedIps = parseCsvList(input.allowedPreviewIps);
  const previewAccessControl: PreviewAccessControlConfig | undefined =
    allowedTokens.length > 0 || allowedIps.length > 0
      ? {
          ...(allowedTokens.length > 0 ? { allowedTokens } : {}),
          ...(allowedIps.length > 0 ? { allowedIps } : {}),
        }
      : undefined;

  let canary: CanaryRoutingConfig | undefined;
  if (input.canaryReleasePath) {
    const rolloutPercentage = parseOptionalNumber(input.canaryRolloutPct, 0) ?? 0;
    canary = {
      canaryReleasePath: input.canaryReleasePath.trim(),
      rolloutPercentage: Math.max(0, Math.min(100, rolloutPercentage)),
    };
  }

  return {
    appName,
    environment,
    ...(previewRetentionDays !== undefined ? { previewRetentionDays } : {}),
    ...(domain ? { domain } : {}),
    ...(previewAccessControl ? { previewAccessControl } : {}),
    ...(canary ? { canary } : {}),
  };
};
