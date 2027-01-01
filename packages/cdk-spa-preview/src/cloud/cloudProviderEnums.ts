/** Supported cloud hosting providers implementing the build-once SPA delivery contract (RFC-002 §2.5). */
export const CLOUD_PROVIDER_ID = Object.freeze({
  AWS: 'aws',
  GCP: 'gcp',
  CLOUDFLARE: 'cloudflare',
  HEROKU: 'heroku',
  GITHUB_PAGES: 'github-pages',
  SELF_HOSTED: 'self-hosted',
} as const);

export type CloudProviderId = (typeof CLOUD_PROVIDER_ID)[keyof typeof CLOUD_PROVIDER_ID];

const CLOUD_PROVIDER_ID_SET = new Set<string>(Object.values(CLOUD_PROVIDER_ID));

/** Type guard for `CloudProviderId`. */
export const isCloudProviderId = (value: unknown): value is CloudProviderId =>
  typeof value === 'string' && CLOUD_PROVIDER_ID_SET.has(value);
