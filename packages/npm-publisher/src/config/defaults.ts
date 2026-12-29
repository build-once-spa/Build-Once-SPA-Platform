/** Default public npm registry URL used when no override or env var is supplied. */
export const DEFAULT_NPM_REGISTRY_URL = 'https://registry.npmjs.org/';

/** Default environment variable name holding the npm publish auth token. */
export const DEFAULT_AUTH_TOKEN_ENV = 'NPM_TOKEN';

/** Default npm dist-tag when publishing packages. */
export const DEFAULT_PUBLISH_TAG = 'latest';

/** Returns the runtime process environment map from the package composition root. */
export const resolvePublisherProcessEnv = (): Record<string, string | undefined> => {
  return typeof process !== 'undefined' ? process.env : {};
};
